<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ExerciseNote extends Model
{
    protected $fillable = ['user_id', 'exercise_id', 'note'];
}
