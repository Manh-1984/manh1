
export enum BloomLevel {
  REMEMBER = 'Nhớ',
  UNDERSTAND = 'Hiểu',
  APPLY = 'Vận dụng',
  ANALYZE = 'Phân tích',
  SYNTHESIZE = 'Tổng hợp',
  EVALUATE = 'Đánh giá',
  CREATE = 'Sáng tạo'
}

export interface CLO {
  id: string;
  code: string;
  description: string;
  bloomLevel: BloomLevel;
}

export interface TeachingSegment {
  id: string;
  duration: string;
  content: string;
  method: string;
}

export interface Lesson {
  id: string;
  title: string;
  content: string;
  duration?: number;
  clos: string[];
  preTest: Question[];
  postTest: Question[];
  teachingPlan?: string;
  segments?: TeachingSegment[];
  presentationUrl?: string;
  slideOutline?: string[];
  studentResults?: StudentResult[];
}

export interface Question {
  id: string;
  text: string;
  options: string[];
  correctAnswer: number;
  bloomLevel: BloomLevel;
  cloId: string;
  responseCounts?: number[];
}

export interface StudentResult {
  studentId: string;
  studentName: string;
  preTestScore: number;
  postTestScore: number;
  gapAnalysis?: string;
}

export interface AIAnalysis {
  gaps: string[];
  suggestions: string[];
  modifiedPlan: string;
  detailedTeachingPlan?: string;
  segments?: TeachingSegment[];
  slideOutline?: string[];
  selfStudyGuide?: {
    topic: string;
    resources: string[];
    advice: string;
  }[];
}
