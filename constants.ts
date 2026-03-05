
import { BloomLevel, CLO, Lesson } from './types';

export const INITIAL_CLOS: CLO[] = [
  {
    id: 'clo1',
    code: 'CLO.VT1',
    description: 'Giải thích được nguyên lý truyền dẫn tín hiệu số trong hệ thống viễn thông.',
    bloomLevel: BloomLevel.UNDERSTAND
  },
  {
    id: 'clo2',
    code: 'CLO.VT2',
    description: 'Phân tích được ảnh hưởng của nhiễu và suy hao đến chất lượng đường truyền.',
    bloomLevel: BloomLevel.ANALYZE
  },
  {
    id: 'clo3',
    code: 'CLO.VT3',
    description: 'Thiết kế được sơ đồ khối hệ thống thông tin di động 5G cơ bản.',
    bloomLevel: BloomLevel.CREATE
  }
];

export const INITIAL_LESSON: Lesson = {
  id: 'lesson1',
  title: 'Kỹ thuật Điều chế Số M-QAM',
  content: 'Bài học này tập trung vào kỹ thuật điều chế biên độ trực giao (QAM). Sinh viên sẽ học về sơ đồ chòm sao (constellation diagram), hiệu suất phổ và xác suất lỗi bit (BER).',
  clos: ['clo1', 'clo2'],
  segments: [
    { id: 's1', duration: '15 phút', content: 'Giới thiệu về QAM và lược đồ chòm sao', method: 'Thuyết giảng + Minh họa hình ảnh' },
    { id: 's2', duration: '30 phút', content: 'Phân tích xác suất lỗi bit (BER) trong nhiễu AWGN', method: 'Giải bài tập mẫu + Thảo luận nhóm' },
    { id: 's3', duration: '30 phút', content: 'Mô phỏng điều chế QAM trên phần mềm', method: 'Thực hành máy tính' },
    { id: 's4', duration: '15 phút', content: 'Tổng kết và giải đáp thắc mắc', method: 'Hỏi đáp (Q&A)' }
  ],
  preTest: [
    {
      id: 'q1',
      text: 'Đâu là ưu điểm chính của điều chế QAM so với ASK?',
      options: ['Hiệu suất phổ cao hơn', 'Mạch điện đơn giản hơn', 'Khả năng chống nhiễu tuyệt đối', 'Băng thông rộng hơn'],
      correctAnswer: 0,
      bloomLevel: BloomLevel.UNDERSTAND,
      cloId: 'clo1'
    }
  ],
  postTest: []
};

export const DEMO_STUDENTS = [
  { studentId: 'sv01', studentName: 'Nguyễn Văn A', preTestScore: 40, postTestScore: 85 },
  { studentId: 'sv02', studentName: 'Trần Thị B', preTestScore: 30, postTestScore: 70 },
  { studentId: 'sv03', studentName: 'Lê Văn C', preTestScore: 60, postTestScore: 90 },
  { studentId: 'sv04', studentName: 'Phạm Minh D', preTestScore: 20, postTestScore: 65 },
  { studentId: 'sv05', studentName: 'Hoàng Kim E', preTestScore: 50, postTestScore: 80 },
];
