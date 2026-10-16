<?php

use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment('appleEdu V1.0 Stable');
})->purpose('Display appleEdu status');

use App\Models\LandlordUser;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

Artisan::command('appleedu:superadmin:create', function () {
    $name = $this->ask('Superadmin name');
    $email = mb_strtolower(trim($this->ask('Superadmin email')));
    Validator::make(
        ['name' => $name, 'email' => $email],
        ['name' => ['required', 'string', 'max:150'], 'email' => ['required', 'email', 'max:255', 'unique:landlord_users,email']],
    )->validate();

    $password = $this->secret('Password (minimum 14 characters)');
    $confirmation = $this->secret('Confirm password');
    if (strlen($password) < 14 || ! hash_equals($password, $confirmation)) {
        throw ValidationException::withMessages([
            'password' => ['Password must be at least 14 characters and match its confirmation.'],
        ]);
    }

    LandlordUser::query()->create([
        'name' => $name,
        'email' => $email,
        'password' => $password,
        'role' => 'superadmin',
    ]);

    $this->info('Superadmin created successfully.');
})->purpose('Create the first central SaaS superadmin account');
