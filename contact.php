<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function finish(int $status): never {
    http_response_code($status);
    echo json_encode(['ok' => $status === 200]);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') finish(405);
$config = file_get_contents(__DIR__ . '/config/config.js');
$settings = json_decode(rtrim(trim(explode('=', $config, 2)[1] ?? ''), ';'), true);
if (!is_array($settings)) finish(500);
foreach (['name'=>100,'email'=>254,'topic'=>100,'message'=>4000,'privacy'=>3] as $key=>$limit) {
    $value = $_POST[$key] ?? null;
    if (!is_string($value) || trim($value) === '' || !preg_match('/^.{1,'.$limit.'}$/usD', $value)) finish(422);
    $input[$key] = trim($value);
}
if (!empty($_POST['website']) || $input['privacy'] !== 'yes' ||
    !filter_var($input['email'], FILTER_VALIDATE_EMAIL) ||
    !in_array($input['topic'], $settings['form']['topics'], true) ||
    preg_match('/[\r\n]/', $input['name'].$input['email'])) finish(422);
$to = $settings['email'];
if (!filter_var($to, FILTER_VALIDATE_EMAIL) || str_ends_with($to, '.example') || !function_exists('mail')) finish(503);
$body = "From: {$input['name']} <{$input['email']}>\nTopic: {$input['topic']}\n\n{$input['message']}";
$headers = ['From'=>$to,'Reply-To'=>$input['email'],'Content-Type'=>'text/plain; charset=UTF-8'];
$sent = @mail($to, '=?UTF-8?B?'.base64_encode($settings['form']['subject']).'?=', $body, $headers);
finish($sent ? 200 : 503);
