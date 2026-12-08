<?php
declare(strict_types=1);

function password_policy_errors(string $password): array
{
    $errors = [];
    if (preg_match('//u', $password) !== 1) {
        return ['Password contains invalid characters.'];
    }
    if (mb_strlen($password, 'UTF-8') < 8) {
        $errors[] = 'Password must be at least 8 characters long.';
    }
    if (strlen($password) > 72) {
        $errors[] = 'Password must not exceed 72 bytes.';
    }
    if (!preg_match('/[a-z]/', $password)) {
        $errors[] = 'Password must include a lowercase letter.';
    }
    if (!preg_match('/[A-Z]/', $password)) {
        $errors[] = 'Password must include an uppercase letter.';
    }
    if (!preg_match('/[0-9]/', $password)) {
        $errors[] = 'Password must include a number.';
    }
    if (!preg_match('/[^\p{L}\p{N}]/u', $password)) {
        $errors[] = 'Password must include a special character.';
    }

    return $errors;
}
