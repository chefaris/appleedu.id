<?php
namespace App\Http\Controllers\Api\V1\Student;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\ClassEnrollment;
use App\Services\AttendanceService;
use App\Services\AppleEduNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class AttendanceController extends Controller
{
    public function __construct(
        private AttendanceService $attendance,
        private AppleEduNotificationService $notifications,
    ) {}

    private function classGroupIds(Request $request)
    {
        $query = ClassEnrollment::where('student_id',$request->user()->id)->where('status','active');
        if (! $request->boolean('all_years')) {
            $query->whereHas('classGroup.academicYear', fn ($q) => $q->where('is_active', true));
        }
        return $query->pluck('class_group_id');
    }

    private function accessible(Request $request)
    {
        $ids=$this->classGroupIds($request);
        return AttendanceSession::where('school_id',$request->user()->school_id)->whereHas('classroom.teachingAssignment',fn($q)=>$q->whereIn('class_group_id',$ids));
    }

    public function active(Request $request): JsonResponse
    {
        $now=now();
        $items=$this->accessible($request)->where('status','open')->where('opens_at','<=',$now)->where('closes_at','>=',$now)->with(['classroom.teachingAssignment.subject:id,code,name','classroom.teachingAssignment.classGroup:id,name'])->latest('opens_at')->get();
        $records=AttendanceRecord::where('student_id',$request->user()->id)->whereIn('attendance_session_id',$items->pluck('id'))->get()->keyBy('attendance_session_id');
        $items->each(fn($session)=>$session->setAttribute('my_record',$records->get($session->id)));
        return response()->json(['data'=>$items]);
    }

    public function history(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'from_date' => ['nullable', 'date'],
            'to_date' => ['nullable', 'date', 'after_or_equal:from_date'],
        ]);
        $query = AttendanceRecord::where('student_id',$request->user()->id)
            ->with(['session.classroom.teachingAssignment.subject:id,code,name','session.classroom.teachingAssignment.classGroup:id,name']);
        if (! empty($filters['from_date'])) {
            $query->whereDate('checked_in_at', '>=', $filters['from_date']);
        }
        if (! empty($filters['to_date'])) {
            $query->whereDate('checked_in_at', '<=', $filters['to_date']);
        }
        $items=$query->latest('checked_in_at')->limit(80)->get();
        return response()->json(['data'=>$items]);
    }

    public function checkIn(Request $request, int $id): JsonResponse
    {
        $session=$this->accessible($request)->with('classroom')->findOrFail($id);
        $now=now();
        if($session->status!=='open'||$now->lt($session->opens_at)||$now->gt($session->closes_at)) return response()->json(['message'=>'Sesi absensi belum dibuka atau sudah ditutup.'],422);
        if(AttendanceRecord::where('attendance_session_id',$session->id)->where('student_id',$request->user()->id)->whereNotIn('status',['absent'])->exists()) return response()->json(['message'=>'Anda sudah tercatat pada sesi ini.'],422);

        $rules=['qr_token'=>['nullable','string','max:100'],'latitude'=>['nullable','numeric','between:-90,90'],'longitude'=>['nullable','numeric','between:-180,180'],'accuracy'=>['nullable','numeric','min:0','max:10000'],'gps_accuracy'=>['nullable','numeric','min:0','max:10000'],'selfie'=>['nullable','image','max:8192']];
        $data=$request->validate($rules);

        if(!$this->attendance->validateQrToken($session,$data['qr_token']??null,$now)) return response()->json(['message'=>'QR/code sudah tidak valid. Minta kode terbaru dari guru.'],422);

        if($session->require_selfie && !$request->hasFile('selfie')) return response()->json(['message'=>'Selfie wajib untuk sesi ini.'],422);
        $selfiePath=$request->hasFile('selfie')?$request->file('selfie')->store('attendance/selfies/'.$session->id,'public'):null;
        $status=$session->late_after && $now->gt($session->late_after)?'late':'present';
        $methods=[]; if($session->require_dynamic_qr)$methods[]='qr'; if($session->require_selfie)$methods[]='selfie'; if(!$methods)$methods[]='web';

        $session->loadMissing('classroom.teachingAssignment.classGroup');
        $record=DB::transaction(function() use($session,$request,$status,$methods,$now,$data,$selfiePath) {
            $record=AttendanceRecord::updateOrCreate(['attendance_session_id'=>$session->id,'student_id'=>$request->user()->id],[
                'status'=>$status,'method'=>implode('+',$methods),'checked_in_at'=>$now,'latitude'=>$data['latitude']??null,'longitude'=>$data['longitude']??null,'distance_meters'=>null,'gps_accuracy'=>$data['accuracy']??$data['gps_accuracy']??null,'selfie_path'=>$selfiePath,'verified_by'=>null,'note'=>null,'meta'=>['ip'=>$request->ip(),'user_agent'=>mb_strimwidth((string)$request->userAgent(),0,500,'')],
            ]);
            $classGroup=$session->classroom?->teachingAssignment?->classGroup;
            if($classGroup) {
                $studentName=$request->user()->name;
                $this->notifications->notifyClassGroupTeachers(
                    $classGroup,
                    'attendance',
                    'Check-in siswa: '.$studentName,
                    $studentName.' telah melakukan check-in untuk '.$session->title.'.',
                    '/attendance',
                    ['attendance_session_id'=>$session->id,'student_id'=>$request->user()->id,'attendance_record_id'=>$record->id],
                );
            }
            return $record;
        });
        return response()->json(['data'=>$record]);
    }
}
