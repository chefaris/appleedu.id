<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (!Schema::hasTable('whatsapp_broadcast_logs')) {
            Schema::create('whatsapp_broadcast_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('sender_id')->constrained('users')->cascadeOnDelete();
                $table->string('recipient_name');
                $table->string('recipient_phone', 30);
                $table->string('recipient_role', 20)->default('parent'); // parent, student, teacher
                $table->string('message_type', 50); // attendance, assignment_reminder, announcement, general
                $table->text('message_body');
                $table->string('delivery_mode', 30)->default('direct_link'); // direct_link, gateway_api
                $table->string('status', 20)->default('sent'); // sent, failed, queued
                $table->string('reference_type', 50)->nullable();
                $table->unsignedBigInteger('reference_id')->nullable();
                $table->timestamps();

                $table->index(['sender_id', 'created_at']);
                $table->index('message_type');
            });
        }

        // Tambah kolom konfigurasi WA gateway pada tabel schools jika belum ada
        Schema::table('schools', function (Blueprint $table) {
            if (!Schema::hasColumn('schools', 'whatsapp_gateway_provider')) {
                $table->string('whatsapp_gateway_provider', 50)->default('manual_direct')->after('phone');
            }
            if (!Schema::hasColumn('schools', 'whatsapp_gateway_token')) {
                $table->string('whatsapp_gateway_token')->nullable()->after('whatsapp_gateway_provider');
            }
            if (!Schema::hasColumn('schools', 'whatsapp_gateway_endpoint')) {
                $table->string('whatsapp_gateway_endpoint')->nullable()->after('whatsapp_gateway_token');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('whatsapp_broadcast_logs');

        Schema::table('schools', function (Blueprint $table) {
            if (Schema::hasColumn('schools', 'whatsapp_gateway_endpoint')) {
                $table->dropColumn('whatsapp_gateway_endpoint');
            }
            if (Schema::hasColumn('schools', 'whatsapp_gateway_token')) {
                $table->dropColumn('whatsapp_gateway_token');
            }
            if (Schema::hasColumn('schools', 'whatsapp_gateway_provider')) {
                $table->dropColumn('whatsapp_gateway_provider');
            }
        });
    }
};
