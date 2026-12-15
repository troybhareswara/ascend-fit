<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Optional Invite-Only Email Whitelist
    |--------------------------------------------------------------------------
    |
    | Comma-separated list of allowed emails (e.g. "you@gmail.com,friend@gmail.com").
    | Leave ASCEND_ALLOWED_EMAILS empty in .env for open registration.
    | Cached safely by `php artisan config:cache`.
    |
    */

    'allowed_emails' => array_values(array_filter(
        array_map(
            static fn (string $email): string => strtolower(trim($email)),
            explode(',', (string) env('ASCEND_ALLOWED_EMAILS', ''))
        )
    )),

    /*
    |--------------------------------------------------------------------------
    | Admin Dashboard Email Access
    |--------------------------------------------------------------------------
    |
    | Comma-separated emails allowed to access /admin. Defaults to the owner's
    | primary email if ASCEND_ADMIN_EMAILS is unset in .env.
    |
    */

    'admin_emails' => array_values(array_filter(
        array_map(
            static fn (string $email): string => strtolower(trim($email)),
            explode(',', (string) env('ASCEND_ADMIN_EMAILS', 'troybhareswara@gmail.com'))
        )
    )),

];
