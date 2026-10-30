<?php

use App\Http\Controllers\Api\V1\AssignmentFileController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\MaterialFileController;
use Illuminate\Support\Facades\Route;

Route::get('/login', fn () => redirect('/'))->name('login');

Route::prefix('api/v1/auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware(['tenant.or.central', 'throttle:10,1']);

    Route::post('/logout', [AuthController::class, 'logout'])
        ->middleware(['tenant.or.central', 'auth:sanctum,landlord']);
});

Route::middleware(['tenant.required', 'auth:web,sanctum', 'enforce_subscription_quota'])->prefix('api/v1')->group(function () {
    Route::get('/material-files/{id}', MaterialFileController::class);
    Route::get('/assignment-files/{kind}/{id}', AssignmentFileController::class)->where('kind', 'attachment|submission');
});
