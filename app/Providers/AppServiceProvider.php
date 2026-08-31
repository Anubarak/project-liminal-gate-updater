<?php

namespace App\Providers;

use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Important -> it's usually said to NOT place this here, but in the boot method.
        // however, our plugins will boot before this service provider and plugins will use http instead
        // of https because we are too late there
        Url::forceScheme('https');
        Url::forceHttps(true);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
