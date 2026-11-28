import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import Login from '@/pages/Login'
import SuperAdminLogin from '@/pages/SuperAdminLogin'
import ForgotPassword from '@/pages/ForgotPassword'
import AdminPasswordResets from '@/pages/AdminPasswordResets'
import { PublicOnly, RequireAnyRole, RequireAuth, RequirePortal, RequireRole, RootRedirect } from '@/features/auth/RouteGuards'
import { useTenant } from '@/TenantContext'
import { TenantSuspendedScreen } from '@/components/shared/TenantSuspendedScreen'

const StudentDashboard = lazy(() => import('@/pages/StudentDashboard'))
const TeacherDashboard = lazy(() => import('@/pages/TeacherDashboard'))
const AdminDashboard = lazy(() => import('@/pages/AdminDashboard'))
const SuperAdminDashboard = lazy(() => import('@/pages/SuperAdminDashboard'))
const AdminAcademic = lazy(() => import('@/pages/AdminAcademic'))
const AdminActivityLog = lazy(() => import('@/pages/AdminActivityLog'))
const TeacherClassrooms = lazy(() => import('@/pages/TeacherClassrooms'))
const TeacherClassroomEditor = lazy(() => import('@/pages/TeacherClassroomEditor'))
const Courses = lazy(() => import('@/pages/Courses'))
const CourseDetail = lazy(() => import('@/pages/CourseDetail'))
const Material = lazy(() => import('@/pages/Material'))
const Assignments = lazy(() => import('@/pages/Assignments'))
const TeacherAssignmentEditor = lazy(() => import('@/pages/TeacherAssignmentEditor'))
const TeacherSubmissionReview = lazy(() => import('@/pages/TeacherSubmissionReview'))
const StudentAssignmentDetail = lazy(() => import('@/pages/StudentAssignmentDetail'))
const Quiz = lazy(() => import('@/pages/Quiz'))
const TeacherQuizEditor = lazy(() => import('@/pages/TeacherQuizEditor'))
const TeacherQuizAttemptReview = lazy(() => import('@/pages/TeacherQuizAttemptReview'))
const StudentQuizDetail = lazy(() => import('@/pages/StudentQuizDetail'))
const StudentQuizAttempt = lazy(() => import('@/pages/StudentQuizAttempt'))
const StudentQuizResult = lazy(() => import('@/pages/StudentQuizResult'))
const Calendar = lazy(() => import('@/pages/Calendar'))
const ClassSchedules = lazy(() => import('@/pages/ClassSchedules'))
const ParentPortal = lazy(() => import('@/pages/ParentPortal'))
const Grades = lazy(() => import('@/pages/Grades'))
const TeacherGradebookDetail = lazy(() => import('@/pages/TeacherGradebookDetail'))
const StudentGradeDetail = lazy(() => import('@/pages/StudentGradeDetail'))
const Profile = lazy(() => import('@/pages/Profile'))
const Communications = lazy(() => import('@/pages/Communications'))
const Attendance = lazy(() => import('@/pages/Attendance'))

function PageFallback() {
  return <div className="grid min-h-screen place-items-center bg-[#F6F8FB] px-6">
    <div className="text-center">
      <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
      <p className="mt-3 text-xs font-medium text-slate-500">Membuka halaman...</p>
    </div>
  </div>
}

function AppShell() {
  const { tenant, status, refreshTenant, isLandlord } = useTenant()

  if (status === 'unavailable') {
    return <div className="grid min-h-screen place-items-center bg-[#F6F8FB] px-6"><div className="max-w-md text-center"><h1 className="text-xl font-bold text-slate-900">Sekolah tidak dapat diakses</h1><p className="mt-2 text-sm leading-6 text-slate-600">Domain tenant tidak terdaftar atau server tenant sedang tidak tersedia. Periksa alamat sekolah atau hubungi administrator.</p><button onClick={() => void refreshTenant()} className="mt-5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">Coba lagi</button></div></div>
  }

  if (tenant?.status && ['suspended', 'terminated', 'provisioning', 'failed'].includes(String(tenant.status))) {
    return <TenantSuspendedScreen />
  }

  return (
    <>
    {tenant && ['trial', 'grace_period', 'expired'].includes(tenant.status) && <div role="status" className={`px-4 py-2 text-center text-sm font-medium ${tenant.status === 'expired' ? 'bg-red-100 text-red-900' : 'bg-amber-100 text-amber-900'}`}>
      {tenant.status === 'grace_period'
        ? `Sekolah dalam masa tenggang${tenant.license?.grace_period_ends_at ? ` hingga ${tenant.license.grace_period_ends_at}` : ''}. Segera hubungi administrator untuk memperpanjang layanan.`
        : tenant.status === 'expired'
          ? 'Langganan sekolah telah berakhir. Akses saat ini hanya-baca; hubungi administrator untuk memperpanjang.'
          : `Sekolah masih dalam masa trial${tenant.license?.ends_at ? ` hingga ${tenant.license.ends_at}` : ''}.`}
    </div>}
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={isLandlord ? <Navigate to="/superadmin/login" replace /> : <PublicOnly><Login portal="tenant" /></PublicOnly>} />
        <Route path="/superadmin/login" element={isLandlord ? <PublicOnly><SuperAdminLogin /></PublicOnly> : <Navigate to="/login" replace />} />
        <Route path="/forgot-password" element={isLandlord ? <Navigate to="/superadmin/login" replace /> : <ForgotPassword />} />
        <Route path="/parent" element={isLandlord ? <Navigate to="/superadmin/login" replace /> : <ParentPortal />} />
        <Route path="/portal-ortu" element={<Navigate to="/parent" replace />} />

        <Route element={<RequireAuth />}>
          <Route element={<RequirePortal portal="tenant" />}>
            <Route path="/student" element={<RequireRole role="student"><StudentDashboard /></RequireRole>} />
            <Route path="/teacher" element={<RequireRole role="teacher"><TeacherDashboard /></RequireRole>} />
            <Route path="/teacher/classrooms" element={<RequireRole role="teacher"><TeacherClassrooms /></RequireRole>} />
            <Route path="/teacher/classrooms/:id" element={<RequireRole role="teacher"><TeacherClassroomEditor /></RequireRole>} />
            <Route path="/admin" element={<RequireRole role="admin"><AdminDashboard /></RequireRole>} />
            <Route path="/admin/academic" element={<RequireRole role="admin"><AdminAcademic /></RequireRole>} />
            <Route path="/admin/password-resets" element={<RequireRole role="admin"><AdminPasswordResets /></RequireRole>} />
            <Route path="/admin/activity-logs" element={<RequireRole role="admin"><AdminActivityLog /></RequireRole>} />
            <Route path="/courses" element={<RequireAnyRole roles={['admin', 'teacher', 'student']}><Courses /></RequireAnyRole>} />
            <Route path="/courses/:id" element={<RequireRole role="student"><CourseDetail /></RequireRole>} />
            <Route path="/courses/:courseId/materials/:materialId" element={<RequireRole role="student"><Material /></RequireRole>} />
            <Route path="/assignments" element={<RequireAnyRole roles={['admin', 'teacher', 'student']}><Assignments /></RequireAnyRole>} />
            <Route path="/assignments/:id" element={<RequireRole role="student"><StudentAssignmentDetail /></RequireRole>} />
            <Route path="/teacher/assignments/:id" element={<RequireRole role="teacher"><TeacherAssignmentEditor /></RequireRole>} />
            <Route path="/teacher/submissions/:id" element={<RequireRole role="teacher"><TeacherSubmissionReview /></RequireRole>} />
            <Route path="/quiz" element={<RequireAnyRole roles={['admin', 'teacher', 'student']}><Quiz /></RequireAnyRole>} />
            <Route path="/quiz/:id" element={<RequireRole role="student"><StudentQuizDetail /></RequireRole>} />
            <Route path="/quiz/attempts/:attemptId" element={<RequireRole role="student"><StudentQuizAttempt /></RequireRole>} />
            <Route path="/quiz/results/:attemptId" element={<RequireRole role="student"><StudentQuizResult /></RequireRole>} />
            <Route path="/teacher/quizzes/:id" element={<RequireRole role="teacher"><TeacherQuizEditor /></RequireRole>} />
            <Route path="/teacher/quiz-attempts/:attemptId" element={<RequireRole role="teacher"><TeacherQuizAttemptReview /></RequireRole>} />
            <Route path="/communications" element={<RequireAnyRole roles={['admin', 'teacher', 'student']}><Communications /></RequireAnyRole>} />
            <Route path="/attendance" element={<RequireAnyRole roles={['admin', 'teacher', 'student']}><Attendance /></RequireAnyRole>} />
            <Route path="/schedules" element={<RequireAnyRole roles={['admin', 'teacher', 'student']}><ClassSchedules /></RequireAnyRole>} />
            <Route path="/calendar" element={<RequireAnyRole roles={['admin', 'teacher', 'student']}><Calendar /></RequireAnyRole>} />
            <Route path="/grades" element={<RequireAnyRole roles={['admin', 'teacher', 'student']}><Grades /></RequireAnyRole>} />
            <Route path="/grades/:classroomId" element={<RequireRole role="student"><StudentGradeDetail /></RequireRole>} />
            <Route path="/teacher/gradebook/:classroomId" element={<RequireRole role="teacher"><TeacherGradebookDetail /></RequireRole>} />
            <Route path="/profile" element={<RequireAnyRole roles={['admin', 'teacher', 'student']}><Profile /></RequireAnyRole>} />
          </Route>
          <Route element={<RequirePortal portal="superadmin" />}>
            <Route path="/superadmin" element={<RequireRole role="superadmin"><SuperAdminDashboard /></RequireRole>} />
          </Route>
        </Route>

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </Suspense>
    </>
  )
}

export default function App() {
  return <AppShell />
}
