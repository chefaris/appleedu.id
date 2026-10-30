import { apiRequest, ensureCsrfCookie } from '@/lib/api/client'

export type AssignmentMeta = {
  id:number; weekly_hours:number;
  subject?:{id:number;code:string;name:string}; class_group?:{id:number;name:string;grade_level:number};
  semester?:{id:number;name:string}; classroom?:{id:number;teaching_assignment_id:number;title:string;status:string}|null
}

export type MaterialProgress = {status:string;progress_percent:number;last_position_seconds:number;completed_at?:string|null}
export type LearningMaterial = {
  id:number; course_section_id:number; title:string; type:'video'|'pdf'|'link'|'text'|'file'; summary?:string|null;
  content?:string|null; external_url?:string|null; file_url?:string|null; original_name?:string|null; mime_type?:string|null;
  file_size?:number|null; duration_minutes?:number|null; position:number; is_preview:boolean; is_published:boolean;
  student_progress?:MaterialProgress|null
}
export type CourseSection = {id:number;classroom_id:number;title:string;description?:string|null;position:number;is_published:boolean;materials:LearningMaterial[]}
export type Classroom = {
  id:number; school_id:number; teaching_assignment_id:number; title:string; code?:string|null; description?:string|null;
  status:'draft'|'published'|'archived'; published_at?:string|null; created_at?:string; updated_at?:string; sections_count?:number;materials_count?:number;
  completed_materials_count?:number;progress_percent?:number;
  teaching_assignment?:{id:number;subject?:{id:number;code:string;name:string};class_group?:{id:number;name:string;grade_level:number};teacher?:{id:number;name:string};semester?:{id:number;name:string}};
  sections?:CourseSection[]
}

export type MonitoringSummary = {
  total_classrooms: number
  published_classrooms: number
  draft_classrooms: number
  total_sections: number
  total_materials: number
  total_assignments: number
  total_quizzes: number
  assigned_teachers_count: number
  active_teachers_count: number
}

export type EnrolledStudentItem = {
  id: number
  student?: { id: number; name: string; username: string; email: string; phone?: string | null }
}

export type MonitoredClassroom = Classroom & {
  assignments_count?: number
  quizzes_count?: number
  teaching_assignment?: {
    id: number
    subject?: { id: number; code: string; name: string; category?: string }
    class_group?: {
      id: number
      name: string
      grade_level: number
      capacity?: number
      academic_year_id?: number
      academicYear?: { id: number; name: string }
      enrollments?: EnrolledStudentItem[]
    }
    teacher?: { id: number; name: string; username: string; email: string; phone?: string | null }
    semester?: { id: number; name: string }
  }
  creator?: { id: number; name: string; email?: string }
  assignments?: Array<{ id: number; title: string; due_at?: string | null; submissions_count?: number }>
  quizzes?: Array<{ id: number; title: string; duration_minutes: number; attempts_count?: number }>
}

export type MonitoringFilterOptions = {
  academic_years: Array<{ id: number; name: string; is_active: boolean }>
  subjects: Array<{ id: number; code: string; name: string }>
  teachers: Array<{ id: number; name: string }>
}

export type MonitoringResponse = {
  summary: MonitoringSummary
  filter_options: MonitoringFilterOptions
  classrooms: MonitoredClassroom[]
}

type Data<T>={data:T}
async function jsonMutate<T>(path:string,method:string,body?:unknown){await ensureCsrfCookie();return apiRequest<Data<T>>(path,{method,body:body?JSON.stringify(body):undefined})}

export const classroomApi={
  admin:{
    monitoring:(params?:{
      search?: string
      status?: string
      teacher_id?: number
      subject_id?: number
      academic_year_id?: number
      class_group_id?: number
      from_date?: string
      to_date?: string
    })=>{
      const q = new URLSearchParams()
      if (params?.search) q.set('search', params.search)
      if (params?.status && params.status !== 'all') q.set('status', params.status)
      if (params?.teacher_id) q.set('teacher_id', String(params.teacher_id))
      if (params?.subject_id) q.set('subject_id', String(params.subject_id))
      if (params?.academic_year_id) q.set('academic_year_id', String(params.academic_year_id))
      if (params?.class_group_id) q.set('class_group_id', String(params.class_group_id))
      if (params?.from_date) q.set('from_date', params.from_date)
      if (params?.to_date) q.set('to_date', params.to_date)
      const qs = q.toString()
      return apiRequest<Data<MonitoringResponse>>(`/admin/classrooms/monitoring${qs ? `?${qs}` : ''}`)
    },
    detail:(id:number)=>apiRequest<Data<MonitoredClassroom>>(`/admin/classrooms/monitoring/${id}`),
  },
  teacher:{
    list:(params?:{academic_year_id?:number;all_years?:boolean})=>{
      const q = new URLSearchParams()
      if (params?.academic_year_id) q.set('academic_year_id', String(params.academic_year_id))
      if (params?.all_years) q.set('all_years', '1')
      const qs = q.toString()
      return apiRequest<{data:Classroom[];meta?:{academic_years:Array<{id:number;name:string;is_active:boolean}>;active_academic_year?:{id:number;name:string}}}>(`/teacher/classrooms${qs?`?${qs}`:''}`)
    },
    meta:(academicYearId?:number)=>{
      return apiRequest<Data<AssignmentMeta[]>>(academicYearId?`/teacher/classrooms/meta?academic_year_id=${academicYearId}`:'/teacher/classrooms/meta')
    },
    get:(id:number)=>apiRequest<Data<Classroom>>(`/teacher/classrooms/${id}`),
    create:(body:{teaching_assignment_id:number;title:string;description?:string})=>jsonMutate<Classroom>('/teacher/classrooms','POST',body),
    cloneContent:(classroomId:number,sourceClassroomId:number)=>jsonMutate<{cloned_sections_count:number;cloned_materials_count:number}>(`/teacher/classrooms/${classroomId}/clone-content`,'POST',{source_classroom_id:sourceClassroomId}),
    update:(id:number,body:{title:string;description?:string})=>jsonMutate<Classroom>(`/teacher/classrooms/${id}`,'PUT',body),
    publish:(id:number,published:boolean)=>jsonMutate<Classroom>(`/teacher/classrooms/${id}/publish`,'POST',{published}),
    remove:async(id:number)=>{await ensureCsrfCookie();return apiRequest(`/teacher/classrooms/${id}`,{method:'DELETE'})},
    addSection:(classroomId:number,body:{title:string;description?:string;is_published?:boolean})=>jsonMutate<CourseSection>(`/teacher/classrooms/${classroomId}/sections`,'POST',body),
    updateSection:(id:number,body:{title?:string;description?:string;is_published?:boolean})=>jsonMutate<CourseSection>(`/teacher/sections/${id}`,'PUT',body),
    removeSection:async(id:number)=>{await ensureCsrfCookie();return apiRequest(`/teacher/sections/${id}`,{method:'DELETE'})},
    saveMaterial:async(sectionId:number,id:number|null,body:{title:string;type:string;summary?:string;content?:string;external_url?:string;duration_minutes?:number;is_preview?:boolean;is_published?:boolean;file?:File|null})=>{
      await ensureCsrfCookie(); const form=new FormData();
      form.append('title',body.title);form.append('type',body.type);form.append('summary',body.summary??'');form.append('content',body.content??'');form.append('external_url',body.external_url??'');
      if(body.duration_minutes)form.append('duration_minutes',String(body.duration_minutes));form.append('is_preview',body.is_preview?'1':'0');form.append('is_published',body.is_published?'1':'0');if(body.file)form.append('file',body.file)
      return apiRequest<Data<LearningMaterial>>(id?`/teacher/materials/${id}`:`/teacher/sections/${sectionId}/materials`,{method:'POST',body:form})
    },
    publishMaterial:(id:number,published:boolean)=>jsonMutate<LearningMaterial>(`/teacher/materials/${id}/publish`,'POST',{published}),
    removeMaterial:async(id:number)=>{await ensureCsrfCookie();return apiRequest(`/teacher/materials/${id}`,{method:'DELETE'})},
  },
  student:{
    list:(params?:{all_years?:boolean})=>{
      return apiRequest<{data:Classroom[];meta?:{active_academic_year?:{id:number;name:string};active_semester?:{id:number;name:string;number:number}}}>(params?.all_years?'/student/classrooms?all_years=1':'/student/classrooms')
    },
    get:(id:number)=>apiRequest<Data<Classroom>>(`/student/classrooms/${id}`),
    material:(id:number)=>apiRequest<Data<{material:LearningMaterial&{section?:CourseSection};progress:MaterialProgress|null;navigation:{previous:{id:number;title:string}|null;next:{id:number;title:string}|null}}>>(`/student/materials/${id}`),
    progress:(id:number,body:{progress_percent?:number;last_position_seconds?:number;completed?:boolean})=>jsonMutate<MaterialProgress>(`/student/materials/${id}/progress`,'POST',body),
  }
}
