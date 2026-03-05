
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  INITIAL_CLOS, 
  INITIAL_LESSON, 
  DEMO_STUDENTS 
} from './constants';
import { CLO, Lesson, StudentResult, AIAnalysis, BloomLevel, Question, TeachingSegment } from './types';
import { analyzeTeachingData, generateQuestions, generateSelfStudyGuide } from './services/geminiService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell, Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from 'recharts';

declare const mammoth: any;
declare const pdfjsLib: any;

const App: React.FC = () => {
  const [apiKey, setApiKey] = useState<string>(localStorage.getItem('gemini_api_key') || '');
  const [activeTab, setActiveTab] = useState<'clo' | 'lesson' | 'evaluation' | 'report'>('clo');
  
  const [clos, setClos] = useState<CLO[]>(() => {
    const saved = localStorage.getItem('clos');
    return saved ? JSON.parse(saved) : INITIAL_CLOS;
  });
  const [showCloModal, setShowCloModal] = useState(false);
  const [editingClo, setEditingClo] = useState<CLO | null>(null);

  const [lessons, setLessons] = useState<Lesson[]>(() => {
    const saved = localStorage.getItem('lessons');
    return saved ? JSON.parse(saved) : [INITIAL_LESSON];
  });
  const [currentLessonId, setCurrentLessonId] = useState<string>(lessons[0]?.id || '');
  const [studentResults, setStudentResults] = useState<StudentResult[]>(DEMO_STUDENTS);
  
  // States for AI Question Generation Config
  const [numQuestionsToGen, setNumQuestionsToGen] = useState<number>(3);
  const [targetBloomToGen, setTargetBloomToGen] = useState<BloomLevel>(BloomLevel.UNDERSTAND);
  const [testDuration, setTestDuration] = useState<number>(15);

  const [numQuestionsToGenPost, setNumQuestionsToGenPost] = useState<number>(3);
  const [targetBloomToGenPost, setTargetBloomToGenPost] = useState<BloomLevel>(BloomLevel.APPLY);
  const [testDurationPost, setTestDurationPost] = useState<number>(20);

  const [isLoading, setIsLoading] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [selfStudyGuide, setSelfStudyGuide] = useState<any[] | null>(null);
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem('clos', JSON.stringify(clos));
  }, [clos]);

  useEffect(() => {
    localStorage.setItem('lessons', JSON.stringify(lessons));
  }, [lessons]);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSaveApiKey = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const key = formData.get('apiKey') as string;
    setApiKey(key);
    localStorage.setItem('gemini_api_key', key);
    showToast('Đã lưu API Key!', 'success');
  };

  const currentLesson = lessons.find(l => l.id === currentLessonId) || lessons[0];

  const handleRunAIAnalysis = async () => {
    if (!apiKey) {
      showToast('Vui lòng nhập Gemini API Key trước!', 'error');
      return;
    }
    setIsLoading(true);
    try {
      const lessonClos = clos.filter(c => currentLesson.clos.includes(c.id));
      const result = await analyzeTeachingData(apiKey, currentLesson, lessonClos, studentResults);
      setAiAnalysis(result);
      
      if (result.segments) {
        const updatedSegments = result.segments.map((s: any, idx: number) => ({
          ...s,
          id: `seg-ai-${Date.now()}-${idx}`
        }));
        
        const updatedLessons = lessons.map(l => 
          l.id === currentLesson.id ? { 
            ...l, 
            segments: updatedSegments, 
            slideOutline: result.slideOutline || [] 
          } : l
        );
        setLessons(updatedLessons);
      }
      showToast('AI đã hoàn tất phân tích & tối ưu bài giảng!', 'success');
    } catch (error) {
      showToast('Lỗi khi gọi AI API', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const downloadSlideOutline = () => {
    if (!currentLesson.slideOutline || currentLesson.slideOutline.length === 0) {
      showToast('Chưa có đề cương slide để tải xuống!', 'error');
      return;
    }
    const content = currentLesson.slideOutline.map((slide, index) => `SLIDE ${index + 1}:\n${slide}`).join('\n\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `De_cuong_Slide_${currentLesson.title.replace(/\s+/g, '_')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống đề cương slide!', 'success');
  };

  const handleGenerateQuestions = async (isPostTest: boolean) => {
    if (!apiKey) {
      showToast('Vui lòng nhập Gemini API Key!', 'error');
      return;
    }
    setIsLoading(true);
    try {
      const lessonClos = clos.filter(c => currentLesson.clos.includes(c.id));
      const num = isPostTest ? numQuestionsToGenPost : numQuestionsToGen;
      const bloom = isPostTest ? targetBloomToGenPost : targetBloomToGen;
      
      const newQuestions = await generateQuestions(apiKey, currentLesson.content, lessonClos, num, bloom);
      const initializedQuestions = newQuestions.map((q: Question) => ({
        ...q,
        id: `q-ai-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        responseCounts: [0, 0, 0, 0]
      }));
      
      const field = isPostTest ? 'postTest' : 'preTest';
      const updatedLessons = lessons.map(l => 
        l.id === currentLesson.id ? { ...l, [field]: [...l[field], ...initializedQuestions] } : l
      );
      setLessons(updatedLessons);
      showToast(`Đã tạo câu hỏi cho ${isPostTest ? 'Post-test' : 'Pre-test'}!`, 'success');
    } catch (error) {
      showToast('Lỗi khi tạo câu hỏi', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateSelfStudy = async () => {
    if (!apiKey) {
      showToast('Vui lòng nhập Gemini API Key!', 'error');
      return;
    }
    setIsLoading(true);
    try {
      const guide = await generateSelfStudyGuide(apiKey, currentLesson.title, cloComparisonResults);
      setSelfStudyGuide(guide);
      showToast('Đã tạo hướng dẫn tự học từ AI!', 'success');
    } catch (error) {
      showToast('Lỗi khi tạo hướng dẫn', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveClo = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newClo: CLO = {
      id: editingClo?.id || `clo-${Date.now()}`,
      code: formData.get('code') as string,
      description: formData.get('description') as string,
      bloomLevel: formData.get('bloomLevel') as BloomLevel,
    };
    if (editingClo) {
      setClos(clos.map(c => c.id === editingClo.id ? newClo : c));
    } else {
      setClos([...clos, newClo]);
    }
    setShowCloModal(false);
    setEditingClo(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsingFile(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      let extractedText = "";
      if (file.name.endsWith('.docx')) {
        const result = await mammoth.extractRawText({ arrayBuffer });
        extractedText = result.value;
      } else if (file.name.endsWith('.pdf')) {
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let text = "";
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          text += content.items.map((item: any) => item.str).join(" ") + "\n";
        }
        extractedText = text;
      }
      if (extractedText) updateLessonBasic('content', extractedText);
    } catch (error) {
      showToast('Lỗi khi đọc file', 'error');
    } finally {
      setIsParsingFile(false);
    }
  };

  const updateResponseCounts = (isPostTest: boolean, questionId: string, counts: number[]) => {
    const field = isPostTest ? 'postTest' : 'preTest';
    const updatedLessons = lessons.map(l => {
      if (l.id === currentLesson.id) {
        return {
          ...l,
          [field]: l[field].map(q => q.id === questionId ? { ...q, responseCounts: counts } : q)
        };
      }
      return l;
    });
    setLessons(updatedLessons);
  };

  const updateQuestion = (isPostTest: boolean, questionId: string, updates: Partial<Question>) => {
    const field = isPostTest ? 'postTest' : 'preTest';
    const updatedLessons = lessons.map(l => {
      if (l.id === currentLesson.id) {
        return {
          ...l,
          [field]: l[field].map(q => q.id === questionId ? { ...q, ...updates } : q)
        };
      }
      return l;
    });
    setLessons(updatedLessons);
  };

  const updateLessonBasic = (field: keyof Lesson, value: any) => {
    const updatedLessons = lessons.map(l => 
      l.id === currentLesson.id ? { ...l, [field]: value } : l
    );
    setLessons(updatedLessons);
  };

  const updateSegment = (segmentId: string, field: keyof TeachingSegment, value: string) => {
    const updatedSegments = (currentLesson.segments || []).map(s => 
      s.id === segmentId ? { ...s, [field]: value } : s
    );
    updateLessonBasic('segments', updatedSegments);
  };

  const addNewSegment = () => {
    const newSeg: TeachingSegment = {
      id: `seg-${Date.now()}`,
      duration: '10 phút',
      content: 'Nội dung giảng dạy mới...',
      method: 'Thuyết giảng'
    };
    updateLessonBasic('segments', [...(currentLesson.segments || []), newSeg]);
  };

  const removeSegment = (id: string) => {
    updateLessonBasic('segments', (currentLesson.segments || []).filter(s => s.id !== id));
  };

  const getBloomColor = (level: BloomLevel) => {
    switch (level) {
      case BloomLevel.REMEMBER: return 'bg-slate-100 text-slate-600';
      case BloomLevel.UNDERSTAND: return 'bg-blue-50 text-blue-600';
      case BloomLevel.APPLY: return 'bg-green-50 text-green-600';
      case BloomLevel.ANALYZE: return 'bg-yellow-50 text-yellow-600';
      case BloomLevel.SYNTHESIZE: return 'bg-purple-50 text-purple-600';
      case BloomLevel.EVALUATE: return 'bg-orange-50 text-orange-600';
      case BloomLevel.CREATE: return 'bg-red-50 text-red-600';
      default: return 'bg-slate-100 text-slate-600';
    }
  };

  const cloComparisonResults = useMemo(() => {
    return clos.map(clo => {
      const preQuestions = currentLesson.preTest.filter(q => q.cloId === clo.id || q.cloId === clo.code);
      const postQuestions = currentLesson.postTest.filter(q => q.cloId === clo.id || q.cloId === clo.code);
      
      const calc = (qs: Question[]) => {
        let correct = 0, total = 0;
        qs.forEach(q => {
          if (q.responseCounts) {
            correct += q.responseCounts[q.correctAnswer];
            total += q.responseCounts.reduce((a, b) => a + b, 0);
          }
        });
        return total > 0 ? Math.round((correct / total) * 100) : 0;
      };

      const preScore = calc(preQuestions);
      const postScore = calc(postQuestions);

      return {
        subject: clo.code,
        description: clo.description,
        preScore,
        postScore,
        gain: postScore - preScore
      };
    });
  }, [clos, currentLesson.preTest, currentLesson.postTest]);

  const avgPostScore = useMemo(() => {
    const valid = currentLesson.postTest.filter(q => q.responseCounts?.some(c => c > 0));
    let correct = 0, total = 0;
    valid.forEach(q => {
      correct += q.responseCounts![q.correctAnswer];
      total += q.responseCounts!.reduce((a, b) => a + b, 0);
    });
    return total > 0 ? Math.round((correct / total) * 100) : 0;
  }, [currentLesson.postTest]);

  return (
    <div className="min-h-screen flex flex-col md:flex-row text-slate-800">
      <aside className="w-full md:w-64 bg-white border-r border-slate-200 flex flex-col sticky top-0 md:h-screen z-10">
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-main flex items-center justify-center text-white text-xl shadow-lg">
            <i className="fa-solid fa-satellite-dish"></i>
          </div>
          <h1 className="font-bold text-xl tracking-tight">TeleEdu</h1>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-1">
          <button onClick={() => setActiveTab('clo')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'clo' ? 'bg-blue-50 text-blue-600 font-semibold shadow-sm' : 'hover:bg-slate-50 text-slate-600'}`}>
            <i className="fa-solid fa-database w-5"></i> Dữ liệu đầu vào
          </button>
          <button onClick={() => setActiveTab('lesson')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'lesson' ? 'bg-blue-50 text-blue-600 font-semibold shadow-sm' : 'hover:bg-slate-50 text-slate-600'}`}>
            <i className="fa-solid fa-book-open w-5"></i> Bài giảng
          </button>
          <button onClick={() => setActiveTab('evaluation')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'evaluation' ? 'bg-blue-50 text-blue-600 font-semibold shadow-sm' : 'hover:bg-slate-50 text-slate-600'}`}>
            <i className="fa-solid fa-square-poll-vertical w-5"></i> Đánh giá đáp ứng CLO
          </button>
          <button onClick={() => setActiveTab('report')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'report' ? 'bg-blue-50 text-blue-600 font-semibold shadow-sm' : 'hover:bg-slate-50 text-slate-600'}`}>
            <i className="fa-solid fa-file-contract w-5"></i> Báo cáo
          </button>
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="p-3 bg-slate-50 rounded-xl text-xs">
            <p className="text-slate-500 mb-2 uppercase font-bold">Cấu hình AI</p>
            <form onSubmit={handleSaveApiKey} className="space-y-2">
              <input name="apiKey" type="password" placeholder="Gemini API Key..." defaultValue={apiKey} className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:ring-1 focus:ring-blue-500" />
              <button type="submit" className="w-full font-semibold bg-slate-800 text-white py-2 rounded-lg hover:bg-slate-700 transition-colors">Lưu Key</button>
            </form>
          </div>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-10 overflow-y-auto custom-scrollbar">
        {toast && (
          <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-xl shadow-2xl animate-bounce text-white font-medium ${toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'}`}>
            {toast.message}
          </div>
        )}

        {/* Tab CLO & Basic Data */}
        {activeTab === 'clo' && (
          <div className="space-y-12 animate-fadeIn pt-4">
            <section className="space-y-6">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                    <i className="fa-solid fa-list-ol"></i>
                  </div>
                  <h3 className="text-xl font-bold">1. Danh mục Chuẩn đầu ra (CLO)</h3>
                </div>
                <button onClick={() => { setEditingClo(null); setShowCloModal(true); }} className="px-5 py-2 bg-slate-800 text-white rounded-xl hover:bg-slate-700 transition-all text-sm font-semibold flex items-center gap-2 shadow-sm">
                  <i className="fa-solid fa-plus text-xs"></i> Thêm CLO mới
                </button>
              </div>
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Mã</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Mô tả năng lực</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Thang Bloom</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {clos.map(clo => (
                      <tr key={clo.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-700">{clo.code}</td>
                        <td className="px-6 py-4 text-sm text-slate-600 max-w-md">{clo.description}</td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase shadow-sm ${getBloomColor(clo.bloomLevel)}`}>
                            {clo.bloomLevel}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button onClick={() => { setEditingClo(clo); setShowCloModal(true); }} className="text-slate-400 hover:text-blue-600 transition-colors mr-3">
                            <i className="fa-solid fa-pen-to-square"></i>
                          </button>
                          <button onClick={() => setClos(clos.filter(c => c.id !== clo.id))} className="text-slate-400 hover:text-red-600 transition-colors">
                            <i className="fa-solid fa-trash"></i>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            
            {/* Pre-test Section */}
            <section className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                   <i className="fa-solid fa-clipboard-question text-lg"></i>
                </div>
                <h3 className="text-xl font-bold">2. Đánh giá năng lực đầu vào (Pre-test)</h3>
              </div>
              
              <div className="bg-indigo-50/50 p-6 rounded-3xl border border-indigo-100 mb-8">
                <div className="flex flex-col md:flex-row gap-6 items-end">
                   <div className="flex-1 space-y-2">
                      <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest ml-1">Số lượng câu hỏi</label>
                      <input type="number" min="1" max="10" className="w-full px-4 py-2.5 bg-white border border-indigo-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 font-bold" value={numQuestionsToGen} onChange={(e) => setNumQuestionsToGen(parseInt(e.target.value) || 1)} />
                   </div>
                   <div className="flex-1 space-y-2">
                      <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest ml-1">Mức Bloom mục tiêu</label>
                      <select className="w-full px-4 py-2.5 bg-white border border-indigo-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 font-bold" value={targetBloomToGen} onChange={(e) => setTargetBloomToGen(e.target.value as BloomLevel)}>
                        {Object.values(BloomLevel).map(lv => <option key={lv} value={lv}>{lv}</option>)}
                      </select>
                   </div>
                   <button onClick={() => handleGenerateQuestions(false)} disabled={isLoading} className="px-8 py-2.5 bg-indigo-600 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-indigo-700 transition-all shadow-md">
                     {isLoading ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-wand-sparkles"></i>} AI tạo đề
                   </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                 <div className="space-y-6 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                    {currentLesson.preTest.map((q, i) => (
                      <div key={q.id} className="p-6 bg-white rounded-3xl border border-slate-200 shadow-sm">
                        <textarea className="w-full p-3 bg-slate-50 rounded-xl text-sm font-bold mb-4 outline-none border border-slate-100 focus:border-blue-200" value={q.text} onChange={(e) => updateQuestion(false, q.id, { text: e.target.value })} rows={2} />
                        <div className="space-y-3">
                           {q.options.map((opt, idx) => (
                             <div key={idx} className="flex items-center gap-3">
                               <input type="radio" checked={q.correctAnswer === idx} onChange={() => updateQuestion(false, q.id, { correctAnswer: idx })} className="accent-green-600 w-4 h-4" />
                               <input className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-lg text-xs" value={opt} onChange={(e) => {
                                 const opts = [...q.options]; opts[idx] = e.target.value; updateQuestion(false, q.id, { options: opts });
                               }} />
                               <input type="number" placeholder="SV" className="w-14 px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] text-center" value={q.responseCounts?.[idx] || ''} onChange={(e) => {
                                 const c = q.responseCounts ? [...q.responseCounts] : [0,0,0,0]; c[idx] = parseInt(e.target.value) || 0; updateResponseCounts(false, q.id, c);
                               }} />
                             </div>
                           ))}
                        </div>
                      </div>
                    ))}
                 </div>
                 <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Mức độ đạt được Pre-test</h4>
                    <div className="w-full h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={cloComparisonResults}>
                          <PolarGrid />
                          <PolarAngleAxis dataKey="subject" />
                          <Radar name="Pre-test" dataKey="preScore" stroke="#4A90E2" fill="#4A90E2" fillOpacity={0.5} />
                          <Tooltip />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                 </div>
              </div>
            </section>
          </div>
        )}

        {/* Tab Bài giảng */}
        {activeTab === 'lesson' && (
          <div className="space-y-10 animate-fadeIn">
            <header className="flex justify-between items-center">
              <div>
                <h2 className="text-3xl font-bold text-slate-900">Thiết kế Bài dạy tối ưu</h2>
                <p className="text-slate-500">AI tự động điều chỉnh kế hoạch dựa trên năng lực đầu vào.</p>
              </div>
              <button onClick={handleRunAIAnalysis} disabled={isLoading} className="px-6 py-2.5 bg-gradient-main text-white rounded-xl hover:opacity-90 transition-all font-semibold flex items-center gap-2 shadow-md">
                   {isLoading ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-wand-magic-sparkles"></i>} Phân tích & Tối ưu AI
              </button>
            </header>

            {aiAnalysis && (
              <section className="bg-white p-8 rounded-[32px] border border-blue-100 shadow-xl relative overflow-hidden">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-3">
                  <i className="fa-solid fa-microchip text-blue-600"></i> Báo cáo Tối ưu từ AI
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="p-5 bg-red-50/50 rounded-2xl border border-red-50">
                    <h4 className="text-[10px] font-black text-red-500 uppercase tracking-widest mb-4">Lỗ hổng kiến thức</h4>
                    <ul className="space-y-2">
                      {aiAnalysis.gaps.map((g, i) => <li key={i} className="text-sm text-slate-700 flex gap-2"><i className="fa-solid fa-circle-exclamation text-red-400 mt-1"></i> {g}</li>)}
                    </ul>
                  </div>
                  <div className="p-5 bg-green-50/50 rounded-2xl border border-green-50">
                    <h4 className="text-[10px] font-black text-green-500 uppercase tracking-widest mb-4">Chiến lược điều chỉnh</h4>
                    <ul className="space-y-2">
                      {aiAnalysis.suggestions.map((s, i) => <li key={i} className="text-sm text-slate-700 flex gap-2"><i className="fa-solid fa-lightbulb text-green-400 mt-1"></i> {s}</li>)}
                    </ul>
                  </div>
                </div>
              </section>
            )}

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
               <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                  <h3 className="font-bold mb-4 flex items-center gap-2"><i className="fa-solid fa-calendar-day text-orange-500"></i> Lộ trình giảng dạy</h3>
                  <div className="space-y-4">
                    {currentLesson.segments?.map((seg, i) => (
                      <div key={seg.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-xs font-black text-slate-400">{seg.duration}</span>
                          <span className="text-[10px] font-bold bg-white px-2 py-1 rounded-lg border border-slate-100">{seg.method}</span>
                        </div>
                        <p className="text-sm font-medium text-slate-700">{seg.content}</p>
                      </div>
                    ))}
                  </div>
               </div>
               <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold flex items-center gap-2"><i className="fa-solid fa-display text-purple-500"></i> Đề cương Slide</h3>
                    {currentLesson.slideOutline && <button onClick={downloadSlideOutline} className="text-[10px] font-bold text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100">Tải đề cương</button>}
                  </div>
                  <div className="space-y-3">
                    {currentLesson.slideOutline?.map((s, i) => (
                      <div key={i} className="flex gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100 text-sm text-slate-600">
                        <span className="w-6 h-6 rounded bg-purple-100 text-purple-600 flex items-center justify-center font-bold text-xs shrink-0">{i+1}</span>
                        {s}
                      </div>
                    ))}
                  </div>
               </div>
            </section>
          </div>
        )}

        {/* Tab Đánh giá đáp ứng CLO (MỚI) */}
        {activeTab === 'evaluation' && (
          <div className="space-y-12 animate-fadeIn">
            <header>
              <h2 className="text-3xl font-bold text-slate-900">Đánh giá đáp ứng Chuẩn đầu ra (CLO)</h2>
              <p className="text-slate-500">Đo lường sự tiến bộ và xác định hướng phát triển tiếp theo.</p>
            </header>

            {/* MỤC 1: Đánh giá năng lực đầu ra (Post-test) */}
            <section className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-green-50 text-green-600 flex items-center justify-center">
                   <i className="fa-solid fa-graduation-cap text-lg"></i>
                </div>
                <h3 className="text-xl font-bold">1. Đánh giá năng lực đầu ra (Post-test)</h3>
              </div>

              <div className="bg-green-50/50 p-6 rounded-3xl border border-green-100 mb-8">
                <div className="flex flex-col md:flex-row gap-6 items-end">
                   <div className="flex-1 space-y-2">
                      <label className="block text-[10px] font-black text-green-600 uppercase tracking-widest ml-1">Số lượng câu hỏi</label>
                      <input type="number" min="1" max="10" className="w-full px-4 py-2.5 bg-white border border-green-100 rounded-xl outline-none focus:ring-2 focus:ring-green-200 font-bold" value={numQuestionsToGenPost} onChange={(e) => setNumQuestionsToGenPost(parseInt(e.target.value) || 1)} />
                   </div>
                   <div className="flex-1 space-y-2">
                      <label className="block text-[10px] font-black text-green-600 uppercase tracking-widest ml-1">Mức Bloom mục tiêu</label>
                      <select className="w-full px-4 py-2.5 bg-white border border-green-100 rounded-xl outline-none focus:ring-2 focus:ring-green-200 font-bold" value={targetBloomToGenPost} onChange={(e) => setTargetBloomToGenPost(e.target.value as BloomLevel)}>
                        {Object.values(BloomLevel).map(lv => <option key={lv} value={lv}>{lv}</option>)}
                      </select>
                   </div>
                   <button onClick={() => handleGenerateQuestions(true)} disabled={isLoading} className="px-8 py-2.5 bg-green-600 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-green-700 transition-all shadow-md">
                     {isLoading ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-wand-sparkles"></i>} AI tạo đề Post-test
                   </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                 <div className="space-y-6 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                    {currentLesson.postTest.map((q, i) => (
                      <div key={q.id} className="p-6 bg-white rounded-3xl border border-slate-200 shadow-sm">
                        <textarea className="w-full p-3 bg-slate-50 rounded-xl text-sm font-bold mb-4 outline-none border border-slate-100 focus:border-green-200" value={q.text} onChange={(e) => updateQuestion(true, q.id, { text: e.target.value })} rows={2} />
                        <div className="space-y-3">
                           {q.options.map((opt, idx) => (
                             <div key={idx} className="flex items-center gap-3">
                               <input type="radio" checked={q.correctAnswer === idx} onChange={() => updateQuestion(true, q.id, { correctAnswer: idx })} className="accent-green-600 w-4 h-4" />
                               <input className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-lg text-xs" value={opt} onChange={(e) => {
                                 const opts = [...q.options]; opts[idx] = e.target.value; updateQuestion(true, q.id, { options: opts });
                               }} />
                               <input type="number" placeholder="SV" className="w-14 px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] text-center" value={q.responseCounts?.[idx] || ''} onChange={(e) => {
                                 const c = q.responseCounts ? [...q.responseCounts] : [0,0,0,0]; c[idx] = parseInt(e.target.value) || 0; updateResponseCounts(true, q.id, c);
                               }} />
                             </div>
                           ))}
                        </div>
                      </div>
                    ))}
                 </div>
                 <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Mức độ đạt được Post-test</h4>
                    <div className="w-full h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={cloComparisonResults}>
                          <PolarGrid />
                          <PolarAngleAxis dataKey="subject" />
                          <Radar name="Post-test" dataKey="postScore" stroke="#10b981" fill="#10b981" fillOpacity={0.5} />
                          <Tooltip />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-8 text-center bg-green-50 p-6 rounded-2xl border border-green-100 w-full">
                       <p className="text-xs font-bold text-green-600 uppercase mb-1">Điểm Trung bình Đầu ra</p>
                       <p className="text-5xl font-black text-green-700">{avgPostScore}%</p>
                    </div>
                 </div>
              </div>
            </section>

            {/* MỤC 2: Phân tích: so sánh kết quả của bài kiểm tra trước và sau */}
            <section className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                   <i className="fa-solid fa-chart-line text-lg"></i>
                </div>
                <h3 className="text-xl font-bold">2. Phân tích so sánh (Pre vs Post)</h3>
              </div>
              <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm h-[400px]">
                 <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={cloComparisonResults}>
                       <XAxis dataKey="subject" axisLine={false} tickLine={false} />
                       <YAxis axisLine={false} tickLine={false} />
                       <Tooltip cursor={{fill: '#f8fafc'}} />
                       <Legend verticalAlign="top" height={36}/>
                       <Bar name="Đầu vào (Pre)" dataKey="preScore" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                       <Bar name="Đầu ra (Post)" dataKey="postScore" fill="#4A90E2" radius={[6, 6, 0, 0]} />
                    </BarChart>
                 </ResponsiveContainer>
              </div>
            </section>

            {/* MỤC 3: Hướng tự học giống cấu trúc báo cáo phân tích và tối ưu */}
            <section className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                    <i className="fa-solid fa-person-chalkboard text-lg"></i>
                  </div>
                  <h3 className="text-xl font-bold">3. Hướng dẫn Tự học & Phát triển</h3>
                </div>
                <button onClick={handleGenerateSelfStudy} disabled={isLoading} className="px-5 py-2 bg-purple-600 text-white rounded-xl font-bold text-xs shadow-md hover:bg-purple-700 transition-all flex items-center gap-2">
                   {isLoading ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-wand-magic"></i>} Tạo hướng dẫn tự học
                </button>
              </div>

              {selfStudyGuide ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-fadeIn">
                   {selfStudyGuide.map((item, i) => (
                     <div key={i} className="bg-white p-8 rounded-3xl border border-purple-100 shadow-lg shadow-purple-500/5 relative">
                        <div className="absolute top-6 right-8 text-purple-200"><i className="fa-solid fa-book-bookmark text-4xl"></i></div>
                        <h4 className="text-lg font-bold text-slate-800 mb-4">{item.topic}</h4>
                        <div className="space-y-4">
                           <div className="p-4 bg-purple-50/50 rounded-2xl border border-purple-50">
                              <p className="text-[10px] font-black text-purple-400 uppercase tracking-widest mb-2">Lời khuyên chuyên gia</p>
                              <p className="text-sm text-slate-700 italic">"{item.advice}"</p>
                           </div>
                           <div>
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Tài liệu tham khảo</p>
                              <ul className="space-y-1">
                                 {item.resources.map((res, j) => (
                                   <li key={j} className="text-xs text-blue-600 hover:underline flex items-center gap-2 cursor-pointer">
                                      <i className="fa-solid fa-link text-[10px]"></i> {res}
                                   </li>
                                 ))}
                              </ul>
                           </div>
                        </div>
                     </div>
                   ))}
                </div>
              ) : (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-16 text-center">
                   <i className="fa-solid fa-robot text-5xl text-slate-200 mb-4"></i>
                   <p className="text-slate-400 font-medium">Bấm nút phía trên để AI phân tích kết quả cuối bài và tạo lộ trình tự học.</p>
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab Báo cáo */}
        {activeTab === 'report' && (
          <div className="space-y-8 animate-fadeIn">
            <header><h2 className="text-3xl font-bold text-slate-900">Báo cáo Tổng kết Năng lực</h2></header>
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
               <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                  <div><h3 className="font-bold text-xl text-slate-800">Bảng chi tiết đáp ứng Chuẩn đầu ra (CLO)</h3></div>
                  <button className="px-6 py-2 bg-slate-800 text-white rounded-xl text-sm font-bold flex items-center gap-2">
                     <i className="fa-solid fa-file-pdf"></i> Xuất Báo cáo PDF
                  </button>
               </div>
               <table className="w-full text-left">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-8 py-4 text-xs font-black text-slate-500 uppercase">Chuẩn CLO</th>
                      <th className="px-8 py-4 text-xs font-black text-slate-500 uppercase text-center">Pre (%)</th>
                      <th className="px-8 py-4 text-xs font-black text-slate-500 uppercase text-center">Post (%)</th>
                      <th className="px-8 py-4 text-xs font-black text-slate-500 uppercase text-center">Mức độ tăng</th>
                      <th className="px-8 py-4 text-xs font-black text-slate-500 uppercase text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cloComparisonResults.map((clo, i) => (
                      <tr key={i} className="hover:bg-slate-50/30 transition-all">
                        <td className="px-8 py-5 font-bold text-slate-700">{clo.subject}</td>
                        <td className="px-8 py-5 text-center text-slate-400">{clo.preScore}%</td>
                        <td className="px-8 py-5 text-center font-black text-blue-600">{clo.postScore}%</td>
                        <td className="px-8 py-5 text-center">
                           <span className={`text-xs font-bold ${clo.gain >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                             {clo.gain >= 0 ? '+' : ''}{clo.gain}%
                           </span>
                        </td>
                        <td className="px-8 py-5 text-right">
                           <span className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase ${clo.postScore >= 70 ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                             {clo.postScore >= 70 ? 'Đã đạt' : 'Cần hỗ trợ'}
                           </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
               </table>
            </div>
          </div>
        )}
      </main>

      {/* CLO Modal */}
      {showCloModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-fadeIn">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="text-xl font-bold">{editingClo ? 'Chỉnh sửa CLO' : 'Thêm mới CLO'}</h3>
              <button onClick={() => setShowCloModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            <form onSubmit={handleSaveClo} className="p-6 space-y-4">
              <div><label className="block text-sm font-bold text-slate-700 mb-1">Mã chuẩn (Code)</label><input name="code" defaultValue={editingClo?.code} required className="w-full px-4 py-2.5 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500" placeholder="VD: CLO.VT1" /></div>
              <div><label className="block text-sm font-bold text-slate-700 mb-1">Mô tả</label><textarea name="description" defaultValue={editingClo?.description} required className="w-full px-4 py-2.5 border border-slate-200 rounded-xl h-24 outline-none focus:ring-2 focus:ring-blue-500 resize-none" placeholder="Nhập mô tả chuẩn đầu ra..." /></div>
              <div><label className="block text-sm font-bold text-slate-700 mb-1">Thang Bloom</label>
                <select name="bloomLevel" defaultValue={editingClo?.bloomLevel || BloomLevel.REMEMBER} className="w-full px-4 py-2.5 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500">
                  {Object.values(BloomLevel).map(level => <option key={level} value={level}>{level}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowCloModal(false)} className="flex-1 px-4 py-3 bg-slate-100 rounded-xl font-bold">Hủy</button>
                <button type="submit" className="flex-1 px-4 py-3 bg-gradient-main text-white rounded-xl font-bold shadow-md">Lưu</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
