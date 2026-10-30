import { useAuth } from '@/features/auth/AuthContext'
import StudentAssignments from '@/pages/StudentAssignments'
import TeacherAssignments from '@/pages/TeacherAssignments'
import AdminActivityLog from '@/pages/AdminActivityLog'

export default function Assignments() {
  const { user } = useAuth()
  if (user?.role === 'teacher') return <TeacherAssignments />
  if (user?.role === 'student') return <StudentAssignments />
  return <AdminActivityLog />
}
