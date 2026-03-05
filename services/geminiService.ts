
import { GoogleGenAI, Type } from "@google/genai";
import { Lesson, CLO, StudentResult, BloomLevel } from "../types";

export const analyzeTeachingData = async (
  apiKey: string,
  lesson: Lesson,
  clos: CLO[],
  results: StudentResult[]
) => {
  const ai = new GoogleGenAI({ apiKey });
  
  const prompt = `
    Bạn là một chuyên gia giáo dục Viễn thông hàng đầu. Hãy phân tích kết quả Pre-test sau đây để tối ưu hóa bài giảng:
    
    Tên Bài học: ${lesson.title}
    Nội dung gốc: ${lesson.content}
    Chuẩn đầu ra (CLO): ${clos.map(c => `${c.code}: ${c.description} (Bloom: ${c.bloomLevel})`).join(', ')}
    Kết quả trung bình Pre-test của lớp: ${results.length > 0 ? (results.reduce((acc, r) => acc + r.preTestScore, 0) / results.length).toFixed(1) : 0}%
    
    YÊU CẦU THỰC HIỆN:
    1. Phân tích lỗ hổng kiến thức: Dựa trên kết quả, sinh viên đang yếu ở phần nào?
    2. Gợi ý điều chỉnh: Cần tập trung thêm vào đâu, bớt phần nào?
    3. Thiết kế Lộ trình giảng dạy (Teaching Segments): Chia bài học thành các phần nhỏ. 
    4. Thiết kế Đề cương Bài giảng trình chiếu (Slide Outline).

    TRẢ VỀ ĐỊNH DẠNG JSON:
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            gaps: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            modifiedPlan: { type: Type.STRING },
            segments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  duration: { type: Type.STRING },
                  content: { type: Type.STRING },
                  method: { type: Type.STRING }
                },
                required: ["duration", "content", "method"]
              }
            },
            slideOutline: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["gaps", "suggestions", "modifiedPlan", "segments", "slideOutline"]
        }
      }
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Gemini Error:", error);
    throw error;
  }
};

export const generateQuestions = async (
  apiKey: string,
  lessonContent: string,
  clos: CLO[],
  numQuestions: number,
  targetBloom: BloomLevel
) => {
  const ai = new GoogleGenAI({ apiKey });
  const prompt = `
    Dựa trên nội dung bài giảng Viễn thông sau: "${lessonContent}"
    Hãy tạo đúng ${numQuestions} câu hỏi trắc nghiệm (mỗi câu 4 lựa chọn).
    Đa số các câu hỏi phải tập trung vào mức độ Bloom: ${targetBloom}.
    Phân bổ theo CLO: ${clos.map(c => `${c.code}`).join(', ')}.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              text: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswer: { type: Type.INTEGER },
              bloomLevel: { type: Type.STRING },
              cloId: { type: Type.STRING }
            },
            required: ["text", "options", "correctAnswer", "bloomLevel", "cloId"]
          }
        }
      }
    });
    return JSON.parse(response.text);
  } catch (error) {
    console.error("Gemini Error:", error);
    throw error;
  }
};

export const generateSelfStudyGuide = async (
  apiKey: string,
  lessonTitle: string,
  cloResults: any[]
) => {
  const ai = new GoogleGenAI({ apiKey });
  const lowClos = cloResults.filter(c => c.postScore < 70).map(c => `${c.subject}: ${c.description} (Đạt ${c.postScore}%)`);
  
  const prompt = `
    Dựa trên kết quả học tập của bài "${lessonTitle}", các chuẩn đầu ra (CLO) sau đây sinh viên đạt kết quả thấp:
    ${lowClos.join('\n')}
    
    Hãy tạo hướng dẫn tự học và tài liệu bổ trợ cho sinh viên để khắc phục các lỗ hổng này.
    TRẢ VỀ JSON:
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING, description: "Chủ đề cần tự học bổ sung" },
              resources: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Danh sách tài liệu/link tham khảo" },
              advice: { type: Type.STRING, description: "Lời khuyên từ chuyên gia về cách học phần này" }
            },
            required: ["topic", "resources", "advice"]
          }
        }
      }
    });
    return JSON.parse(response.text);
  } catch (error) {
    throw error;
  }
};
