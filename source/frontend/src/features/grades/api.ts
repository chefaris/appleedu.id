import { apiRequest, ensureCsrfCookie } from '@/lib/api/client'

export type GradeSettings={
  assignment_weight:number; quiz_weight:number; passing_grade:number;
  missing_as_zero:boolean; status:'draft'|'published'; published_at?:string|null
}
export type GradeStudent={
  student:{id:number;name:string;username:string;subtitle?:string|null}
  assignment_average:number|null; quiz_average:number|null; adjustment:number;
  adjustment_note?:string|null; final_score:number|null; letter_grade?:string|null;
  passed:boolean; material_progress:number; missing_count:number; risk_flags:string[]
}
export type Gradebook={
  classroom:{id:number;title:string;code?:string|null;subject?:{id:number;code:string;name:string};class_group?:{id:number;name:string};semester?:{id:number;name:string};teacher?:{id:number;name:string}}
  settings:GradeSettings
  assessments:{assignments:Array<{id:number;title:string;max_score:number;due_at?:string|null}>;quizzes:Array<{id:number;title:string;max_score:number;closes_at?:string|null}>}
  students:GradeStudent[]
  summary:{students:number;scored_students:number;class_average:number|null;pass_rate:number|null;at_risk:number;published_materials:number}
}
export type GradebookSummary={id:number;title:string;subject?:{id:number;code:string;name:string};class_group?:{id:number;name:string};settings:GradeSettings;summary:Gradebook['summary']}
export type StudentGradeSummary={id:number;title:string;subject?:{id:number;code:string;name:string};class_group?:{id:number;name:string};published:boolean;published_at?:string|null;passing_grade?:number;final_grade?:{assignment_average:number|null;quiz_average:number|null;adjustment:number;final_score:number;letter_grade:string;result_status:string}|null}
export type StudentGradeDetail={classroom:Gradebook['classroom'];settings:GradeSettings;progress?:{assignment_average:number|null;quiz_average:number|null;material_progress:number;missing_count:number}|null;published:boolean;final_grade?:{assignment_average:number|null;quiz_average:number|null;adjustment:number;final_score:number;letter_grade:string;result_status:string;published_at?:string|null}|null}
export type AdminAnalytics={summary:{classrooms:number;published_gradebooks:number;published_students:number;school_average:number|null;pass_rate:number|null;at_risk:number};classes:Array<{id:number;title:string;subject?:{name:string;code:string};class_group?:{name:string};teacher?:{name:string};grade_status:string;summary:Gradebook['summary']}>}

export type ReportCardTemplateConfig = {
  institution_header: string
  school_name: string
  school_subtext: string
  school_address: string
  report_title: string
  curriculum_name: string
  report_city: string
  report_date: string
  principal_name: string
  principal_nip: string
  curriculum_director_name: string
  curriculum_director_nip: string
  passing_grade_standard: number
  show_kkm: boolean
  show_predicate: boolean
  show_competency: boolean
  show_attendance: boolean
  show_qr_validation: boolean
  watermark_text: string
  logo_url?: string | null
  preset: 'merdeka' | 'vokasi' | 'ringkas'
}

type Data<T>={data:T}
async function json<T>(path:string,method:string,body?:unknown){await ensureCsrfCookie();return apiRequest<Data<T>>(path,{method,body:body?JSON.stringify(body):undefined})}

export const gradeApi={
 teacher:{
  list:()=>apiRequest<Data<GradebookSummary[]>>('/teacher/gradebooks'),
  get:(classroomId:number)=>apiRequest<Data<Gradebook>>(`/teacher/gradebooks/${classroomId}`),
  settings:(classroomId:number,body:{assignment_weight:number;quiz_weight:number;passing_grade:number;missing_as_zero:boolean})=>json<GradeSettings>(`/teacher/gradebooks/${classroomId}/settings`,'PUT',body),
  adjustment:(classroomId:number,studentId:number,body:{points:number;note?:string})=>json(`/teacher/gradebooks/${classroomId}/students/${studentId}/adjustment`,'PUT',body),
  publish:(classroomId:number)=>json<Gradebook>(`/teacher/gradebooks/${classroomId}/publish`,'POST',{}),
  unpublish:(classroomId:number)=>json<Gradebook>(`/teacher/gradebooks/${classroomId}/unpublish`,'POST',{}),
 },
 student:{
  list:()=>apiRequest<Data<StudentGradeSummary[]>>('/student/grades'),
  get:(classroomId:number)=>apiRequest<Data<StudentGradeDetail>>(`/student/grades/${classroomId}`),
 },
 admin:{
  overview:()=>apiRequest<Data<AdminAnalytics>>('/admin/academic/learning-analytics'),
  detail:(classroomId:number)=>apiRequest<Data<Gradebook>>(`/admin/academic/learning-analytics/classrooms/${classroomId}`),
  publish:(classroomId:number)=>json<Gradebook>(`/admin/academic/learning-analytics/classrooms/${classroomId}/publish`,'POST',{}),
  unpublish:(classroomId:number)=>json<Gradebook>(`/admin/academic/learning-analytics/classrooms/${classroomId}/unpublish`,'POST',{}),
  publishAll:()=>json<{message:string}>('/admin/academic/learning-analytics/publish-all','POST',{}),
  studentReportCard:(studentId:number)=>apiRequest<Data<{
    student:{id:number;name:string;username:string;nis?:string;nisn?:string;class_group_name:string;homeroom_teacher:string};
    items:Array<{id:number;title:string;subject?:{id:number;name:string;code:string};teacher?:{id:number;name:string};passing_grade:number;published:boolean;final_grade?:{final_score:number|null;letter_grade:string|null;result_status:string;assignment_average:number|null;quiz_average:number|null}|null}>;
  }>>(`/admin/academic/learning-analytics/students/${studentId}/report-card`),
 },
 template: {
  get: () => apiRequest<Data<ReportCardTemplateConfig>>('/report-card-settings'),
  update: (body: Partial<ReportCardTemplateConfig>) => json<ReportCardTemplateConfig>('/admin/academic/report-card-settings', 'PUT', body),
 }
}
