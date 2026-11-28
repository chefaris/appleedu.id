<?php

use App\Http\Controllers\Api\V1\AuthController;
use Illuminate\Support\Facades\Route;

Route::prefix('api/v1/auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware(['tenant.or.central', 'throttle:10,1']);

    Route::post('/logout', [AuthController::class, 'logout'])
        ->middleware(['tenant.or.central', 'auth:sanctum,landlord']);
});
