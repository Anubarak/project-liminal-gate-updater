<?php

use Illuminate\Support\Facades\Route;

Route::get('/', [\App\Http\Controllers\DefaultController::class, 'index']);
Route::post('/run-update', [\App\Http\Controllers\DefaultController::class, 'runUpdate']);
Route::post('/stop-server', [\App\Http\Controllers\DefaultController::class, 'stopServer']);
Route::post('/start-server', [\App\Http\Controllers\DefaultController::class, 'startServer']);
Route::get('/get-status', [\App\Http\Controllers\DefaultController::class, 'getStatus']);
Route::get('/editor', [\App\Http\Controllers\DefaultController::class, 'editor']);
Route::post('/save-edited-save', [\App\Http\Controllers\DefaultController::class, 'saveEditedSave']);
Route::post('/validate-save', [\App\Http\Controllers\DefaultController::class, 'validateSave']);
Route::post('/import-save', [\App\Http\Controllers\DefaultController::class, 'importSave']);
Route::get('/download-save-file', [\App\Http\Controllers\DefaultController::class, 'downloadSave'])
    ->name('download-save-file');
