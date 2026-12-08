<?php
declare(strict_types=1);

/**
 * Forgot password (used by the log-in pop-up).
 *   POST {do:'send',  email}                          -> emails a 6-digit code
 *   POST {do:'reset', code, password, password2}      -> checks the code and saves the new password
 * The pending reset lives in the visitor's own PHP session (no new database table). The code is stored
 * hashed, expires after CODE_TTL_MINUTES, allows 5 wrong tries, and a new one can be asked for once a minute.
 * The "send" answer is the same whether or not the e-mail belongs to an account.
 */

if (!is_post()) fail('Use POST.', 405);
need_db();
if (current_user()) fail('You are already logged in.', 400);

$pdo = db();
$do  = (string)($_POST['do'] ?? '');

function reset_email(string $to, string $code): array
{
    $ttl  = (int)CODE_TTL_MINUTES;
    $safe = htmlspecialchars($code, ENT_QUOTES, 'UTF-8');
    $text = "WMSU STUDENT COUNCIL FUNDS MANAGEMENT SYSTEM\n\n"
          . "Use this code to reset your password: {$code}\n\n"
          . "It expires in {$ttl} minutes. Do not share it with anyone.\n\n"
          . "If you did not ask to reset your password, ignore this email; your password has not changed.\n";
    $html = '<!DOCTYPE html><html lang="en"><body style="margin:0;padding:30px 12px;background:#F7F3F3;font-family:Arial,Helvetica,sans-serif;color:#14171F">'
          . '<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #F3C9CD;border-radius:12px"><tr><td style="padding:28px 32px">'
          . '<p style="margin:0 0 6px;font-size:12px;letter-spacing:.12em;color:#9C1319;font-weight:bold">WMSU STUDENT COUNCIL FUNDS</p>'
          . '<h1 style="margin:0 0 14px;font-size:22px">Reset your password</h1>'
          . '<p style="margin:0 0 18px;line-height:1.5">Enter this code in the log-in window to choose a new password.</p>'
          . '<p style="margin:0 0 18px;font-size:34px;letter-spacing:.3em;font-weight:bold;color:#B3191F">' . $safe . '</p>'
          . '<p style="margin:0;font-size:13px;color:#6A6561;line-height:1.5">It expires in <strong>' . $ttl . ' minutes</strong>. If you did not ask for this, ignore this email; your password has not changed.</p>'
          . '</td></tr></table></body></html>';
    $r = send_mail($to, 'Reset Your Password | WMSU Student Council Funds', $text, $html);
    return isset($r['ok']) ? [(bool)$r['ok'], (string)($r['error'] ?? '')] : [(bool)($r[0] ?? false), (string)($r[1] ?? '')];
}

function mask_email(string $email): string
{
    [$l, $d] = array_pad(explode('@', $email, 2), 2, '');
    return substr($l, 0, 2) . str_repeat('*', max(1, strlen($l) - 2)) . '@' . $d;
}

if ($do === 'send') {
    $email = strtolower(trim((string)($_POST['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 120) {
        errors_out(['Enter the email address of your account.']);
    }
    $cur = $_SESSION['pw_reset'] ?? null;
    if ($cur && ($cur['email'] ?? '') === $email && (int)($cur['sent'] ?? 0) > time() - 60) {
        errors_out(['Please wait a minute before asking for a new code.']);
    }
    $st = $pdo->prepare('SELECT account_id FROM user_account WHERE email = ?');
    $st->execute([$email]);
    $exists = (bool)$st->fetchColumn();

    $code = new_code();
    $_SESSION['pw_reset'] = [
        'email'    => $email,
        'valid'    => $exists,
        'hash'     => password_hash($code, PASSWORD_DEFAULT),
        'exp'      => time() + CODE_TTL_MINUTES * 60,
        'attempts' => 0,
        'sent'     => time(),
    ];
    unset($_SESSION['dev_reset_code']);
    if ($exists) {
        [$ok, $err] = reset_email($email, $code);
        if (!$ok) {
            unset($_SESSION['pw_reset']);
            fail('We could not send the email. ' . $err, 502);
        }
        if (MAIL_MODE !== 'smtp') $_SESSION['dev_reset_code'] = $code;   // development only, same as sign-up
    }
    out(['ok' => true, 'masked' => mask_email($email), 'ttl' => (int)CODE_TTL_MINUTES,
         'devCode' => (MAIL_MODE !== 'smtp' && $exists) ? $code : null]);
}

if ($do === 'reset') {
    $r = $_SESSION['pw_reset'] ?? null;
    if (!$r) errors_out(['Ask for a code first.']);
    $code  = preg_replace('/\D/', '', (string)($_POST['code'] ?? ''));
    $pass  = (string)($_POST['password'] ?? '');
    $pass2 = (string)($_POST['password2'] ?? '');

    $errors = [];
    if (strlen($pass) < 8 || strlen($pass) > 72) $errors[] = 'Password must be 8 to 72 characters long.';
    elseif (!hash_equals($pass, $pass2)) $errors[] = 'The two passwords do not match.';
    if ($errors) errors_out($errors);

    if ((int)$r['exp'] < time()) {
        unset($_SESSION['pw_reset'], $_SESSION['dev_reset_code']);
        errors_out(['That code has expired. Ask for a new one.']);
    }
    if ((int)$r['attempts'] >= 5) {
        unset($_SESSION['pw_reset'], $_SESSION['dev_reset_code']);
        errors_out(['Too many wrong codes. Ask for a new one.']);
    }
    if (!$r['valid'] || !password_verify($code, (string)$r['hash'])) {
        $_SESSION['pw_reset']['attempts'] = (int)$r['attempts'] + 1;
        $left = 4 - (int)$r['attempts'];
        errors_out(['That code is not correct. ' . ($left > 0 ? "$left tries left." : 'No tries left.')]);
    }

    $pdo->prepare('UPDATE user_account SET password_hash = ?, failed_attempts = 0, locked_until = NULL WHERE email = ?')
        ->execute([password_hash($pass, PASSWORD_DEFAULT), $r['email']]);
    unset($_SESSION['pw_reset'], $_SESSION['dev_reset_code']);
    done('Password updated. Log in with your new password.', ['email' => $r['email']]);
}

fail('Unknown request.', 400);
