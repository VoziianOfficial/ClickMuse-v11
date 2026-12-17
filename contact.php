<?php
declare(strict_types=1);

/*
 * PHP >= 7.4. Получатель ВСЕГДА берётся из email в config/config.js.
 * Конфиг общедоступный: оставляйте объект строгим JSON, без паролей и JS-выражений.
 *
 * Настройки отправки ниже задаются один раз на сервере: через переменные окружения
 * Ploi/PHP-FPM/хостинга либо вместо пустых значений в ЭТОМ PHP-файле.
 * .env автоматически не читается. SMTP-пароль/API-ключ нельзя помещать в config.js.
 * auto выбирает Resend, затем SMTP, затем настроенную серверную mail().
 * После ошибки отправки другой транспорт не вызывается, чтобы не дублировать письма.
 *
 * Hostinger: mail() при работающей серверной почте либо SMTP вашего почтового провайдера.
 * Hetzner/Ploi: внешний SMTP, обычно TLS/587, либо Resend через HTTPS.
 * DigitalOcean/Ploi: при блокировке SMTP используйте Resend через HTTPS/443 (нужен cURL).
 * Cloudflare: не кешируйте contact.php; после правок config.js очищайте его CDN-кеш.
 * SPF/DKIM/DMARC отправителя настройте в DNS у используемого почтового провайдера.
 * Во всех случаях нужен действующий получатель и разрешённый провайдером отправитель.
 * Успех означает принятие письма почтовым сервисом, а не гарантию попадания во «Входящие».
 * Документация: https://docs.digitalocean.com/support/why-is-smtp-blocked/
 * https://docs.hetzner.com/cloud/servers/faq/#why-can-i-not-send-any-mails-from-my-server
 * https://resend.com/docs/api-reference/emails/send-email
 */
$delivery = [
    'transport' => getenv('CONTACT_TRANSPORT') ?: 'auto', // auto | mail | smtp | resend
    'from' => getenv('CONTACT_FROM_EMAIL') ?: '', // Подтверждённый адрес отправителя на вашем домене.
    'smtp_host' => getenv('CONTACT_SMTP_HOST') ?: '',
    'smtp_port' => getenv('CONTACT_SMTP_PORT') ?: '587',
    'smtp_security' => getenv('CONTACT_SMTP_SECURITY') ?: 'tls', // tls (STARTTLS) | ssl (465)
    'smtp_username' => getenv('CONTACT_SMTP_USERNAME') ?: '',
    'smtp_password' => getenv('CONTACT_SMTP_PASSWORD') ?: '',
    'resend_api_key' => getenv('CONTACT_RESEND_API_KEY') ?: '',
];

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');

function finish(int $status): void
{
    http_response_code($status);
    echo json_encode(['ok' => $status === 200]);
    exit;
}

function validText($value, int $limit, bool $multiline = false): bool
{
    return is_string($value) && trim($value) !== '' &&
        preg_match('/\A.{1,' . $limit . '}\z/us', $value) === 1 &&
        !preg_match($multiline ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/', $value);
}

function encodedHeader(string $value): string
{
    // Keep each encoded word below the MIME limit, without splitting UTF-8 characters.
    preg_match_all('/.{1,10}/us', $value, $parts);
    return implode("\r\n ", array_map(function ($part) {
        return '=?UTF-8?B?' . base64_encode($part) . '?=';
    }, $parts[0]));
}

function sendSMTP(array $delivery, string $from, string $to, string $message): void
{
    $host = $delivery['smtp_host'];
    $port = filter_var($delivery['smtp_port'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 65535]]);
    $security = strtolower($delivery['smtp_security']);
    $loopback = in_array($host, ['localhost', '127.0.0.1', '::1'], true);
    $ipv6 = filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) !== false;
    if (!$port || (!$ipv6 && !preg_match('/\A[a-z0-9.-]+\z/i', $host)) ||
        !in_array($security, ['tls', 'ssl', 'none'], true) || ($security === 'none' && !$loopback)) {
        throw new RuntimeException('Invalid SMTP host, port or encryption settings.');
    }
    $context = stream_context_create(['ssl' => [
        'verify_peer' => true, 'verify_peer_name' => true, 'allow_self_signed' => false,
        'peer_name' => $host,
    ]]);
    $socket = @stream_socket_client(($security === 'ssl' ? 'ssl://' : 'tcp://') . ($ipv6 ? '[' . $host . ']' : $host) . ':' . $port,
        $errno, $error, 5, STREAM_CLIENT_CONNECT, $context);
    if (!$socket) throw new RuntimeException('SMTP connection failed. Check host, port and firewall.');
    $deadline = microtime(true) + 22;
    $setTimeout = function () use ($socket, $deadline): void {
        $remaining = $deadline - microtime(true);
        if ($remaining <= 0) throw new RuntimeException('SMTP timeout.');
        stream_set_timeout($socket, max(1, (int) min(8, ceil($remaining))));
    };
    $write = function (string $data) use ($socket, $setTimeout): void {
        while ($data !== '') {
            $setTimeout();
            $written = @fwrite($socket, $data);
            if ($written === false || $written === 0) throw new RuntimeException('SMTP write failed.');
            $data = substr($data, $written);
        }
    };
    $read = function (array $expected) use ($socket, $setTimeout): string {
        $response = '';
        $code = null;
        for ($i = 0; $i < 100; $i++) {
            $setTimeout();
            $line = @fgets($socket, 2048);
            if ($line === false || !preg_match('/\A([0-9]{3})([ -]).*\r?\n\z/', $line, $match)) {
                throw new RuntimeException('SMTP response missing or invalid.');
            }
            if ($code !== null && $code !== (int) $match[1]) throw new RuntimeException('Invalid SMTP multiline response.');
            $code = (int) $match[1];
            $response .= $line;
            if ($match[2] === ' ') {
                if (!in_array($code, $expected, true)) throw new RuntimeException('SMTP rejected request with status ' . $code . '.');
                return $response;
            }
        }
        throw new RuntimeException('SMTP response too long.');
    };
    $command = function (string $command, array $expected) use ($write, $read): string {
        $write($command . "\r\n");
        return $read($expected);
    };
    try {
        $read([220]);
        $domain = substr(strrchr($from, '@'), 1);
        $capabilities = $command('EHLO ' . $domain, [250]);
        if ($security === 'tls') {
            if (stripos($capabilities, 'STARTTLS') === false) throw new RuntimeException('SMTP server does not offer STARTTLS.');
            $command('STARTTLS', [220]);
            $setTimeout();
            if (@stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) !== true) {
                throw new RuntimeException('SMTP TLS certificate or handshake failed.');
            }
            $capabilities = $command('EHLO ' . $domain, [250]);
        }
        if ($delivery['smtp_username'] !== '' || $delivery['smtp_password'] !== '') {
            if ($delivery['smtp_username'] === '' || $delivery['smtp_password'] === '' ||
                strpos($delivery['smtp_username'] . $delivery['smtp_password'], "\0") !== false) {
                throw new RuntimeException('Both SMTP username and password are required.');
            }
            if (preg_match('/\bAUTH[ =][^\r\n]*\bPLAIN\b/i', $capabilities)) {
                $credentials = base64_encode("\0" . $delivery['smtp_username'] . "\0" . $delivery['smtp_password']);
                $response = $command('AUTH PLAIN ' . $credentials, [235, 334]);
                if (substr($response, 0, 3) === '334') $command($credentials, [235]);
            } elseif (preg_match('/\bAUTH[ =][^\r\n]*\bLOGIN\b/i', $capabilities)) {
                $command('AUTH LOGIN', [334]);
                $command(base64_encode($delivery['smtp_username']), [334]);
                $command(base64_encode($delivery['smtp_password']), [235]);
            } else {
                throw new RuntimeException('SMTP server does not offer supported authentication.');
            }
        } elseif (!$loopback) {
            throw new RuntimeException('External SMTP requires authentication.');
        }
        $command('MAIL FROM:<' . $from . '>', [250]);
        $command('RCPT TO:<' . $to . '>', [250, 251]);
        $command('DATA', [354]);
        $write(preg_replace('/^\./m', '..', rtrim($message, "\r\n")) . "\r\n.\r\n");
        $read([250]); // Only acknowledge success after the server accepts the complete message.
        @fwrite($socket, "QUIT\r\n");
    } finally {
        fclose($socket);
    }
}

function sendResend(array $delivery, string $from, string $to, string $subject, string $body, string $replyTo): void
{
    if (!function_exists('curl_init') || !preg_match('/\A[A-Za-z0-9_-]+\z/', $delivery['resend_api_key'])) {
        throw new RuntimeException('Resend requires PHP cURL and a valid API key.');
    }
    $curl = curl_init('https://api.resend.com/emails');
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $delivery['resend_api_key'], 'Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'from' => $from, 'to' => [$to], 'reply_to' => $replyTo,
            'subject' => $subject, 'text' => $body,
        ], JSON_THROW_ON_ERROR),
    ]);
    try {
        $response = curl_exec($curl);
        $status = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
        $result = is_string($response) ? json_decode($response, true) : null;
        if ($status < 200 || $status >= 300 || !is_array($result) || empty($result['id'])) {
            throw new RuntimeException('Resend did not accept the email (HTTP ' . $status . '). Check the key and verified sender.');
        }
    } finally {
        // PHP 8+ releases CurlHandle automatically; curl_close() is deprecated in PHP 8.5.
        if (PHP_VERSION_ID < 80000) curl_close($curl);
    }
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    finish(405);
}
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 65536) finish(413);

try {
    $config = @file_get_contents(__DIR__ . '/config/config.js');
    if ($config === false || !preg_match('/\A\s*window\.agency\s*=\s*(\{.*\})\s*;?\s*\z/s',
        preg_replace('/\A\xEF\xBB\xBF/', '', $config), $match)) {
        throw new RuntimeException('Cannot read config/config.js: expected window.agency = {JSON};');
    }
    $settings = json_decode($match[1], true, 32, JSON_THROW_ON_ERROR);
    if (!is_array($settings) || !validText($settings['name'] ?? null, 100) ||
        !validText($settings['email'] ?? null, 254) ||
        !validText($settings['form']['subject'] ?? null, 200) ||
        !is_array($settings['form']['topics'] ?? null) || !$settings['form']['topics']) {
        throw new RuntimeException('Invalid contact settings in config/config.js.');
    }
    foreach ($settings['form']['topics'] as $topic) {
        if (!validText($topic, 100) || $topic !== trim($topic)) throw new RuntimeException('Invalid form topic in config/config.js.');
    }
    $to = trim($settings['email']);
    if (!filter_var($to, FILTER_VALIDATE_EMAIL) || preg_match('/\.(example|invalid|test)\z/i', $to)) {
        throw new RuntimeException('Replace the placeholder email in config/config.js with a real recipient.');
    }
} catch (Throwable $error) {
    error_log('[contact] Configuration: ' . $error->getMessage());
    finish(500);
}

$input = [];
foreach (['name' => 100, 'email' => 254, 'topic' => 100, 'message' => 4000, 'privacy' => 3] as $key => $limit) {
    $value = $_POST[$key] ?? null;
    if (!validText($value, $limit, $key === 'message')) finish(422);
    $input[$key] = trim($value);
}
$honeypot = $_POST['website'] ?? '';
if (!is_string($honeypot) || trim($honeypot) !== '' || $input['privacy'] !== 'yes' ||
    !filter_var($input['email'], FILTER_VALIDATE_EMAIL) ||
    !in_array($input['topic'], $settings['form']['topics'], true)) finish(422);

try {
    $transport = strtolower($delivery['transport']);
    if ($transport === 'auto') {
        $transport = $delivery['resend_api_key'] !== '' ? 'resend' : ($delivery['smtp_host'] !== '' ? 'smtp' : 'mail');
    }
    // The visitor's email is Reply-To only. Sender identity must belong to this site/mail account.
    $domain = strtolower(preg_replace('/\Awww\./i', '', $_SERVER['SERVER_NAME'] ?? ''));
    $from = trim($delivery['from']);
    if ($from === '' && $transport === 'smtp' && filter_var($delivery['smtp_username'], FILTER_VALIDATE_EMAIL)) {
        $from = $delivery['smtp_username'];
    }
    if ($from === '' && preg_match('/\A[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}\z/i', $domain)) {
        $from = 'no-reply@' . $domain;
    }
    if (!filter_var($from, FILTER_VALIDATE_EMAIL) || !preg_match('/\A[a-z0-9._%+-]+@[a-z0-9.-]+\z/i', $from)) {
        throw new RuntimeException('Set CONTACT_FROM_EMAIL to an authorized sender on your domain.');
    }
    $subject = trim($settings['form']['subject']);
    $body = "Website: {$settings['name']}\nFrom: {$input['name']} <{$input['email']}>\nTopic: {$input['topic']}\n\n" .
        str_replace(["\r\n", "\r"], "\n", $input['message']) . "\n\nPrivacy Policy acknowledged: yes\n";
    $headers = [
        'Date: ' . date(DATE_RFC2822),
        'From: ' . encodedHeader(trim($settings['name'])) . ' <' . $from . '>',
        'Reply-To: ' . $input['email'],
        'Message-ID: <' . bin2hex(random_bytes(16)) . '@' . substr(strrchr($from, '@'), 1) . '>',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
    ];
    $encodedBody = chunk_split(base64_encode($body), 76, "\r\n");
    if ($transport === 'resend') {
        sendResend($delivery, $from, $to, $subject, $body, $input['email']);
    } elseif ($transport === 'smtp') {
        $message = 'To: <' . $to . ">\r\nSubject: " . encodedHeader($subject) . "\r\n" .
            implode("\r\n", $headers) . "\r\n\r\n" . $encodedBody;
        sendSMTP($delivery, $from, $to, $message);
    } elseif ($transport === 'mail') {
        if (!function_exists('mail') || !@mail($to, encodedHeader($subject), $encodedBody, implode("\r\n", $headers), '-f' . $from)) {
            throw new RuntimeException('PHP mail() failed. Configure a local mail relay, SMTP or Resend.');
        }
    } else {
        throw new RuntimeException('CONTACT_TRANSPORT must be auto, mail, smtp or resend.');
    }
} catch (Throwable $error) {
    error_log('[contact] Delivery: ' . $error->getMessage());
    finish(503);
}
finish(200);
