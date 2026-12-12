<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HydrationLog extends Model
{
    protected $fillable = ['user_id', 'logged_date', 'amount_ml'];

    protected function casts(): array
    {
        return ['logged_date' => 'date:Y-m-d'];
    }
}
