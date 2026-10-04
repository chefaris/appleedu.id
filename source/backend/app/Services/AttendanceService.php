<?php
namespace App\Services;

use App\Models\AttendanceSession;
use Carbon\CarbonInterface;

class AttendanceService
{
    public function qrPayload(AttendanceSession $session, ?CarbonInterface $at = null): array
    {
        $at ??= now();
        $seconds = max(10, (int) $session->qr_rotation_seconds);
        $slot = intdiv($at->timestamp, $seconds);
        $token = $this->tokenForSlot($session, $slot);
        $expiresTs = ($slot + 1) * $seconds;

        return [
            'token' => $token,
            'slot' => $slot,
            'expires_at' => now()->setTimestamp($expiresTs)->toIso8601String(),
            'rotation_seconds' => $seconds,
        ];
    }

    public function validateQrToken(AttendanceSession $session, ?string $token, ?CarbonInterface $at = null): bool
    {
        if (!$session->require_dynamic_qr) return true;
        if (!$token) return false;
        $at ??= now();
        $seconds = max(10, (int) $session->qr_rotation_seconds);
        $slot = intdiv($at->timestamp, $seconds);
        foreach ([$slot, $slot - 1] as $candidate) {
            if (hash_equals($this->tokenForSlot($session, $candidate), strtoupper(trim($token)))) return true;
        }
        return false;
    }

    private function tokenForSlot(AttendanceSession $session, int $slot): string
    {
        $secret = (string) $session->getRawOriginal('qr_secret');
        return strtoupper(substr(hash_hmac('sha256', $session->id.'|'.$slot, $secret), 0, 12));
    }

}
