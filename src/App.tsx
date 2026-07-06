import React, { useState, useEffect, useRef } from "react";
import { 
  School as SchoolIcon, 
  Search, 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Download, 
  Upload, 
  Plus, 
  Trash2, 
  Edit2, 
  AlertTriangle, 
  Check, 
  Users, 
  Settings, 
  FileSpreadsheet, 
  Info, 
  RefreshCw, 
  UserCheck, 
  UserX, 
  X, 
  HelpCircle,
  FileText
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { School, Meal, Student, ALLERGY_LIST } from "./types";
import { downloadAllergyExcelTemplate, parseStudentExcel } from "./utils/excel";
import { parseDishAllergy, getAllergyNamesByIds } from "./utils/allergyParser";

export default function App() {
  // --- Persistent State ---
  const [selectedSchool, setSelectedSchool] = useState<School | null>(() => {
    const saved = localStorage.getItem("neis_selected_school");
    return saved ? JSON.parse(saved) : null;
  });
  
  const [students, setStudents] = useState<Student[]>(() => {
    const saved = localStorage.getItem("neis_students");
    return saved ? JSON.parse(saved) : [];
  });

  const [customApiKey, setCustomApiKey] = useState<string>(() => {
    return localStorage.getItem("neis_custom_api_key") || "";
  });

  // --- Normal UI State ---
  const [activeTab, setActiveTab] = useState<"meals" | "students">("meals");
  const [searchQuery, setSearchQuery] = useState("");
  const [schoolSearchResults, setSchoolSearchResults] = useState<School[]>([]);
  const [isSearchingSchools, setIsSearchingSchools] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [showSchoolDropdown, setShowSchoolDropdown] = useState(false);

  // Meal states
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [selectedMealCode, setSelectedMealCode] = useState<string>("2"); // Default: Lunch (중식)
  const [meals, setMeals] = useState<Meal[]>([]);
  const [isLoadingMeals, setIsLoadingMeals] = useState(false);
  const [mealError, setMealError] = useState("");
  const [mealApiMessage, setMealApiMessage] = useState("");

  // Allergy matching states
  const [allergyMode, setAllergyMode] = useState<"none" | "manual" | "student" | "all_students">("all_students");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [manualAllergies, setManualAllergies] = useState<number[]>([]);
  const [manualCustomWordsInput, setManualCustomWordsInput] = useState("");

  // Student editing states
  const [editingStudent, setEditingStudent] = useState<Partial<Student> | null>(null);
  const [studentSearchQuery, setStudentSearchQuery] = useState("");
  const [studentFormAllergies, setStudentFormAllergies] = useState<number[]>([]);
  const [studentFormCustomWords, setStudentFormCustomWords] = useState("");
  const [studentError, setStudentError] = useState("");

  // Settings states
  const [showSettings, setShowSettings] = useState(false);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState("");
  const [uploadErrorMessage, setUploadErrorMessage] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Save persistent states on change
  useEffect(() => {
    if (selectedSchool) {
      localStorage.setItem("neis_selected_school", JSON.stringify(selectedSchool));
    } else {
      localStorage.removeItem("neis_selected_school");
    }
  }, [selectedSchool]);

  useEffect(() => {
    localStorage.setItem("neis_students", JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    localStorage.setItem("neis_custom_api_key", customApiKey);
  }, [customApiKey]);

  // Set default student if list changes and mode is student
  useEffect(() => {
    if (students.length > 0 && !selectedStudentId) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  // --- Fetch Meal Information ---
  useEffect(() => {
    if (!selectedSchool) return;

    const fetchMeals = async () => {
      setIsLoadingMeals(true);
      setMealError("");
      setMealApiMessage("");
      
      const year = currentDate.getFullYear();
      const month = String(currentDate.getMonth() + 1).padStart(2, "0");
      const day = String(currentDate.getDate()).padStart(2, "0");
      const formattedDate = `${year}${month}${day}`;

      try {
        let url = `/api/meal?officeCode=${selectedSchool.officeCode}&schoolCode=${selectedSchool.schoolCode}&date=${formattedDate}`;
        if (customApiKey) {
          url += `&customKey=${encodeURIComponent(customApiKey)}`;
        }

        const res = await fetch(url);
        if (!res.ok) {
          throw new Error("급식 정보를 불러오는데 실패했습니다.");
        }

        const data = await res.json();
        if (data.error) {
          throw new Error(data.error);
        }

        if (data.meals && data.meals.length > 0) {
          setMeals(data.meals);
        } else {
          setMeals([]);
          setMealApiMessage(data.message || "해당 날짜에 등록된 급식 정보가 없습니다.");
        }
      } catch (err: any) {
        setMeals([]);
        setMealError(err.message || "급식 정보를 가져오는 중 서버 통신 에러가 발생했습니다.");
      } finally {
        setIsLoadingMeals(false);
      }
    };

    fetchMeals();
  }, [selectedSchool, currentDate, customApiKey]);

  // --- School Search Logic ---
  const handleSchoolSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearchingSchools(true);
    setSearchError("");
    setSchoolSearchResults([]);

    try {
      let url = `/api/search-school?name=${encodeURIComponent(searchQuery.trim())}`;
      if (customApiKey) {
        url += `&customKey=${encodeURIComponent(customApiKey)}`;
      }

      const res = await fetch(url);
      if (!res.ok) {
        throw new Error("학교 검색 실패");
      }

      const data = await res.json();
      if (data.error) {
        throw new Error(data.error);
      }

      if (data.schools && data.schools.length > 0) {
        setSchoolSearchResults(data.schools);
        setShowSchoolDropdown(true);
      } else {
        setSearchError(data.message || "일치하는 학교가 없습니다. 정확한 이름을 입력해주세요.");
      }
    } catch (err: any) {
      setSearchError(err.message || "학교 조회 도중 서버 통신 에러가 발생했습니다.");
    } finally {
      setIsSearchingSchools(false);
    }
  };

  // --- Date Navigation ---
  const handlePrevDay = () => {
    const prev = new Date(currentDate);
    prev.setDate(currentDate.getDate() - 1);
    setCurrentDate(prev);
  };

  const handleNextDay = () => {
    const next = new Date(currentDate);
    next.setDate(currentDate.getDate() + 1);
    setCurrentDate(next);
  };

  const handleSetToday = () => {
    setCurrentDate(new Date());
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.value) {
      setCurrentDate(new Date(e.target.value));
    }
  };

  const formatDateToYYYYMMDD = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const formatDateToKorean = (date: Date): string => {
    const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
    const y = date.getFullYear();
    const m = date.getMonth() + 1;
    const d = date.getDate();
    const dayName = weekdays[date.getDay()];
    return `${y}년 ${m}월 ${d}일 (${dayName})`;
  };

  // --- Student Management ---
  const handleAddNewStudent = () => {
    setEditingStudent({
      id: "",
      name: "",
      grade: "",
      classNumber: "",
      notes: ""
    });
    setStudentFormAllergies([]);
    setStudentFormCustomWords("");
    setStudentError("");
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    setStudentError("");

    if (!editingStudent?.name?.trim()) {
      setStudentError("학생 이름을 입력해주세요.");
      return;
    }

    const wordsArray = studentFormCustomWords
      .split(/[,/]+/)
      .map(w => w.trim())
      .filter(w => w !== "");

    if (editingStudent.id) {
      // Editing existing student
      setStudents(prev => prev.map(s => {
        if (s.id === editingStudent.id) {
          return {
            ...s,
            name: editingStudent.name!.trim(),
            grade: editingStudent.grade || "",
            classNumber: editingStudent.classNumber || "",
            allergies: studentFormAllergies,
            notes: wordsArray.join(", ") // Save custom words in notes
          };
        }
        return s;
      }));
    } else {
      // Adding new student
      const newStudent: Student = {
        id: `student_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        name: editingStudent.name.trim(),
        grade: editingStudent.grade || "",
        classNumber: editingStudent.classNumber || "",
        allergies: studentFormAllergies,
        notes: wordsArray.join(", ")
      };
      setStudents(prev => [...prev, newStudent]);
    }

    setEditingStudent(null);
  };

  const handleEditStudentClick = (student: Student) => {
    setEditingStudent(student);
    setStudentFormAllergies(student.allergies);
    setStudentFormCustomWords(student.notes);
    setStudentError("");
  };

  const handleDeleteStudent = (id: string) => {
    if (confirm("정말 이 학생을 삭제하시겠습니까?")) {
      setStudents(prev => prev.filter(s => s.id !== id));
      if (selectedStudentId === id) {
        setSelectedStudentId("");
      }
    }
  };

  const toggleAllergyInForm = (id: number) => {
    setStudentFormAllergies(prev => 
      prev.includes(id) ? prev.filter(aId => aId !== id) : [...prev, id]
    );
  };

  // --- Excel Upload ---
  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadSuccessMessage("");
    setUploadErrorMessage("");

    try {
      const parsedStudents = await parseStudentExcel(file);
      if (parsedStudents.length === 0) {
        throw new Error("엑셀 파일에 유효한 학생 데이터가 없습니다. 양식을 다시 확인해 주세요.");
      }

      setStudents(prev => {
        // Simple deduplication or append
        const existingNames = prev.map(s => `${s.name}_${s.grade}_${s.classNumber}`);
        const newUnique = parsedStudents.filter(
          s => !existingNames.includes(`${s.name}_${s.grade}_${s.classNumber}`)
        );
        return [...prev, ...newUnique];
      });

      setUploadSuccessMessage(`성공적으로 학생 ${parsedStudents.length}명을 업로드하였습니다! (기존 학생과 중복인 경우 제외)`);
    } catch (err: any) {
      setUploadErrorMessage(err.message || "엑셀 업로드 처리 중 오류가 발생했습니다.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // --- Get active allergy credentials for highlighting ---
  const getActiveAllergyContext = (): { allergies: number[]; words: string[] } => {
    if (allergyMode === "manual") {
      const words = manualCustomWordsInput
        .split(/[,/]+/)
        .map(w => w.trim())
        .filter(w => w !== "");
      return { allergies: manualAllergies, words };
    }
    
    if (allergyMode === "student") {
      const student = students.find(s => s.id === selectedStudentId);
      if (student) {
        const words = student.notes
          .split(/[,/]+/)
          .map(w => w.trim())
          .filter(w => w !== "");
        return { allergies: student.allergies, words };
      }
    }

    return { allergies: [], words: [] };
  };

  // Filter students based on search query in list
  const filteredStudents = students.filter(student => {
    const query = studentSearchQuery.trim().toLowerCase();
    if (!query) return true;
    return (
      student.name.toLowerCase().includes(query) ||
      student.grade.includes(query) ||
      student.classNumber.includes(query) ||
      student.notes.toLowerCase().includes(query)
    );
  });

  // Today's meal parsed for display (with allergy details)
  const currentMeal = meals.find(m => m.mealCode === selectedMealCode);

  // Parse lines of dishes in current meal
  const parsedDishes = currentMeal 
    ? currentMeal.dishHtml.split("<br/>").map(dishStr => {
        // Standard context
        const context = getActiveAllergyContext();
        
        // Single parsing
        const allergyResult = parseDishAllergy(dishStr, context.allergies, context.words);
        
        // Let's also parse for the entire class to show total alerts
        const studentAlerts: { studentName: string; matchedAllergies: string[] }[] = [];
        
        if (allergyMode === "all_students") {
          students.forEach(student => {
            const sWords = student.notes.split(/[,/]+/).map(w => w.trim()).filter(w => w !== "");
            const res = parseDishAllergy(dishStr, student.allergies, sWords);
            if (res.isMatch) {
              const matchedAllergyNames = [
                ...getAllergyNamesByIds(res.matchedAllergyIds),
                ...res.matchedWords
              ];
              studentAlerts.push({
                studentName: `${student.grade ? student.grade + "학년 " : ""}${student.classNumber ? student.classNumber + "반 " : ""}${student.name}`,
                matchedAllergies: matchedAllergyNames
              });
            }
          });
        }

        return {
          ...allergyResult,
          studentAlerts,
          isClassRisk: studentAlerts.length > 0
        };
      })
    : [];

  const hasAnyDishes = parsedDishes.length > 0;
  
  // Total conflicts in current meal
  const totalClassConflicts = parsedDishes.reduce((acc, dish) => acc + dish.studentAlerts.length, 0);

  return (
    <div className="min-h-screen bg-vibrant-cream text-vibrant-dark flex flex-col antialiased">
      {/* Top Brand Banner */}
      <header className="bg-white border-b-4 border-vibrant-yellow sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-vibrant-coral rounded-2xl flex items-center justify-center shadow-lg transform -rotate-2">
              <span className="text-white text-2xl font-black">S</span>
            </div>
            <div>
              <h1 className="font-display font-black text-xl sm:text-2xl tracking-tight text-vibrant-dark">
                식단조절 고수 <span className="text-vibrant-coral">MEAL MATE</span>
              </h1>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mt-0.5">
                School Nutrition Intelligence System
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2.5 rounded-xl transition-all border-2 ${showSettings ? "bg-vibrant-yellow border-vibrant-dark text-vibrant-dark" : "border-slate-200 text-slate-500 hover:bg-slate-100"}`}
              title="API 설정"
              id="settings-btn"
            >
              <Settings className="w-5 h-5" />
            </button>
            <div className="h-6 w-px bg-slate-200"></div>
            <div className="text-xs font-mono bg-white border border-slate-200 text-slate-600 py-1.5 px-3 rounded-full hidden sm:block shadow-2xs">
              현재일: {new Date().toISOString().split("T")[0]}
            </div>
          </div>
        </div>
      </header>

      {/* API Key Panel (Collapsible) */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-vibrant-dark text-white border-b-4 border-vibrant-yellow overflow-hidden"
          >
            <div className="max-w-4xl mx-auto px-4 py-5 sm:py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="font-display font-black text-white flex items-center gap-2">
                  <Settings className="w-4 h-4 text-vibrant-yellow" />
                  나이스 오픈 API 인증키 관리 (선택)
                </h3>
                <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                  인증키 없이도 일일 요청 한도 내에서 자유롭게 사용 가능합니다. 호출 제한을 해제하고
                  싶은 경우, 교육부 오픈 API 사이트에서 개인 인증키를 발급받아 입력해주세요.
                </p>
              </div>
              <div className="w-full sm:w-auto flex items-center gap-2">
                <input
                  type="password"
                  placeholder="나이스 API KEY 입력"
                  value={customApiKey}
                  onChange={(e) => setCustomApiKey(e.target.value)}
                  className="bg-slate-800 border-2 border-slate-700 text-white rounded-xl px-3 py-2 text-xs w-full sm:w-64 focus:outline-hidden focus:border-vibrant-turquoise placeholder-slate-500 font-mono"
                  id="api-key-input"
                />
                {customApiKey && (
                  <button
                    onClick={() => setCustomApiKey("")}
                    className="p-2 text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col space-y-6">
        
        {/* Tab Selection Row */}
        <div className="flex flex-wrap gap-3 pb-2 border-b border-slate-200">
          <button
            onClick={() => setActiveTab("meals")}
            className={`flex items-center gap-3 p-4 rounded-2xl shadow-xs text-base font-black transition-all ${
              activeTab === "meals"
                ? "bg-vibrant-yellow border-2 border-vibrant-dark text-vibrant-dark transform scale-[1.01]"
                : "bg-white hover:bg-slate-50 border-2 border-slate-200 text-slate-600"
            }`}
            id="tab-meals"
          >
            <SchoolIcon className="w-5 h-5 shrink-0" />
            <span>급식 조회 및 알러지 대조</span>
          </button>
          <button
            onClick={() => setActiveTab("students")}
            className={`flex items-center gap-3 p-4 rounded-2xl shadow-xs text-base font-black transition-all ${
              activeTab === "students"
                ? "bg-vibrant-yellow border-2 border-vibrant-dark text-vibrant-dark transform scale-[1.01]"
                : "bg-white hover:bg-slate-50 border-2 border-slate-200 text-slate-600"
            }`}
            id="tab-students"
          >
            <Users className="w-5 h-5 shrink-0" />
            <span>학생 및 알러지 관리</span>
            {students.length > 0 && (
              <span className="ml-1.5 bg-vibrant-coral text-white text-xs py-0.5 px-2.5 rounded-full font-black">
                {students.length}
              </span>
            )}
          </button>
        </div>

        {/* Tab 1: MEALS */}
        {activeTab === "meals" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* Left/Top Area: School Selection & Date Controller (Lg: 4 columns) */}
            <div className="lg:col-span-4 flex flex-col space-y-6">
              
              {/* School Search Card */}
              <div className="bg-white rounded-[24px] border-2 border-vibrant-lightyellow shadow-sm p-5 space-y-4">
                <div className="flex items-center space-x-2 pb-1 border-b border-slate-100">
                  <div className="p-1.5 bg-vibrant-yellow text-vibrant-dark rounded-lg">
                    <Search className="w-4 h-4" />
                  </div>
                  <h3 className="font-display font-black text-vibrant-dark text-sm">학교 조회</h3>
                </div>

                <form onSubmit={handleSchoolSearch} className="relative space-y-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="학교명 검색 (예: 대진초)"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-slate-50 border-2 border-slate-200 rounded-xl px-3 py-2.5 text-sm w-full focus:outline-hidden focus:border-vibrant-turquoise text-slate-800"
                      id="school-search-input"
                    />
                    <button
                      type="submit"
                      disabled={isSearchingSchools}
                      className="bg-vibrant-turquoise hover:brightness-105 text-white font-black text-sm py-2.5 px-4 rounded-xl transition-all shrink-0 flex items-center justify-center shadow-md"
                      id="school-search-btn"
                    >
                      {isSearchingSchools ? <RefreshCw className="w-4 h-4 animate-spin" /> : "검색"}
                    </button>
                  </div>

                  {searchError && (
                    <p className="text-xs text-vibrant-coral font-bold px-1 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {searchError}
                    </p>
                  )}

                  {/* School Dropdown Results */}
                  <AnimatePresence>
                    {showSchoolDropdown && schoolSearchResults.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute left-0 right-0 mt-1 bg-white border-2 border-slate-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto"
                      >
                        <div className="p-2 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                          <span className="text-xs text-slate-500 font-bold px-2">학교를 선택해주세요</span>
                          <button
                            type="button"
                            onClick={() => setShowSchoolDropdown(false)}
                            className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <ul className="divide-y divide-slate-100">
                          {schoolSearchResults.map((school) => (
                            <li key={school.schoolCode}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSchool(school);
                                  setShowSchoolDropdown(false);
                                  setSearchQuery(school.schoolName);
                                }}
                                className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex flex-col space-y-1"
                              >
                                <span className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                                  {school.schoolName}
                                  <span className="bg-vibrant-yellow text-vibrant-dark text-[10px] py-0.5 px-1.5 rounded-sm font-black">
                                    {school.schoolKind}
                                  </span>
                                </span>
                                <span className="text-xs text-slate-400 flex items-center gap-1">
                                  <span className="font-semibold text-[10px] text-vibrant-coral bg-red-50 px-1 py-0.5 rounded-xs shrink-0">
                                    {school.officeName}
                                  </span>
                                  <span className="truncate">{school.address}</span>
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </form>

                {selectedSchool ? (
                  <div className="bg-[#FFFCEB] rounded-2xl p-4 border-2 border-vibrant-lightyellow flex flex-col space-y-2">
                    <span className="text-[10px] text-vibrant-coral font-bold tracking-wider uppercase">선택된 학교</span>
                    <div>
                      <h4 className="font-display font-black text-vibrant-dark text-base">{selectedSchool.schoolName}</h4>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{selectedSchool.address}</p>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#FFFCEB]/40 rounded-2xl p-4 border-2 border-dashed border-vibrant-lightyellow text-center text-slate-400 space-y-1 py-6">
                    <SchoolIcon className="w-8 h-8 mx-auto text-slate-300 stroke-1" />
                    <p className="text-xs font-bold">급식 조회를 하려면</p>
                    <p className="text-[11px]">위 검색창에서 학교를 먼저 입력해주세요.</p>
                  </div>
                )}
              </div>

              {/* Date Control Panel */}
              <div className="bg-white rounded-[24px] border-2 border-vibrant-lightyellow shadow-sm p-5 space-y-4">
                <div className="flex items-center space-x-2 pb-1 border-b border-slate-100">
                  <div className="p-1.5 bg-vibrant-yellow text-vibrant-dark rounded-lg">
                    <CalendarIcon className="w-4 h-4" />
                  </div>
                  <h3 className="font-display font-black text-vibrant-dark text-sm">날짜 선택</h3>
                </div>

                <div className="space-y-3">
                  {/* Arrows navigation */}
                  <div className="flex items-center justify-between gap-1 bg-slate-50 p-1 rounded-xl border-2 border-slate-200">
                    <button
                      onClick={handlePrevDay}
                      className="p-2 hover:bg-white hover:shadow-xs text-slate-600 rounded-lg transition-all"
                      title="이전 날짜"
                      id="prev-day-btn"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-mono text-xs font-black text-slate-700">
                      {formatDateToYYYYMMDD(currentDate)}
                    </span>
                    <button
                      onClick={handleNextDay}
                      className="p-2 hover:bg-white hover:shadow-xs text-slate-600 rounded-lg transition-all"
                      title="다음 날짜"
                      id="next-day-btn"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Manual date picker and Today buttons */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2 relative flex items-center">
                      <input
                        type="date"
                        value={formatDateToYYYYMMDD(currentDate)}
                        onChange={handleDateChange}
                        className="bg-slate-50 border-2 border-slate-200 text-slate-800 rounded-xl px-2.5 py-1.5 text-xs w-full focus:outline-hidden focus:border-vibrant-turquoise font-bold"
                        id="date-picker-input"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSetToday}
                      className="bg-vibrant-yellow border-2 border-vibrant-dark hover:brightness-105 text-vibrant-dark font-black text-xs py-1.5 px-3 rounded-xl transition-all shadow-sm"
                      id="today-btn"
                    >
                      오늘
                    </button>
                  </div>
                </div>
              </div>

              {/* Allergy Settings View Option */}
              <div className="bg-white rounded-[24px] border-2 border-vibrant-lightyellow shadow-sm p-5 space-y-4">
                <div className="flex items-center space-x-2 pb-1 border-b border-slate-100">
                  <div className="p-1.5 bg-vibrant-lightred text-vibrant-coral rounded-lg">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <h3 className="font-display font-black text-vibrant-dark text-sm">알러지 표시 모드</h3>
                </div>

                <div className="flex flex-col space-y-2">
                  <button
                    onClick={() => setAllergyMode("all_students")}
                    className={`text-left p-3.5 rounded-2xl border-2 text-xs flex flex-col space-y-1 transition-all ${
                      allergyMode === "all_students"
                        ? "bg-vibrant-lightred border-vibrant-coral text-vibrant-dark shadow-sm"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-600"
                    }`}
                    id="allergy-mode-all"
                  >
                    <span className="font-black flex items-center gap-1.5 text-vibrant-coral">
                      <Users className="w-4 h-4" />
                      학급 전체 대조 (위험 맵)
                    </span>
                    <span className={`text-[10px] leading-relaxed ${allergyMode === "all_students" ? "text-slate-700 font-bold" : "text-slate-400"}`}>
                      등록된 학생 전원과 급식을 대조해 위해 요인을 한번에 확인합니다.
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setAllergyMode("student");
                      if (students.length > 0 && !selectedStudentId) {
                        setSelectedStudentId(students[0].id);
                      }
                    }}
                    className={`text-left p-3.5 rounded-2xl border-2 text-xs flex flex-col space-y-1 transition-all ${
                      allergyMode === "student"
                        ? "bg-[#FFFCEB] border-vibrant-yellow text-vibrant-dark shadow-sm"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-600"
                    }`}
                    id="allergy-mode-student"
                  >
                    <span className="font-black flex items-center gap-1.5 text-[#D4A300]">
                      <UserCheck className="w-4 h-4" />
                      특정 학생별 대조
                    </span>
                    <span className={`text-[10px] leading-relaxed ${allergyMode === "student" ? "text-slate-700 font-bold" : "text-slate-400"}`}>
                      선택한 학생의 19가지 기본 알러지 및 개별 맞춤 단어를 대조합니다.
                    </span>
                  </button>

                  <button
                    onClick={() => setAllergyMode("manual")}
                    className={`text-left p-3.5 rounded-2xl border-2 text-xs flex flex-col space-y-1 transition-all ${
                      allergyMode === "manual"
                        ? "bg-rose-50/70 border-rose-300 text-vibrant-dark shadow-sm"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-600"
                    }`}
                    id="allergy-mode-manual"
                  >
                    <span className="font-black flex items-center gap-1.5 text-rose-700">
                      <Check className="w-4 h-4" />
                      직접 수동 선택 대조
                    </span>
                    <span className={`text-[10px] leading-relaxed ${allergyMode === "manual" ? "text-slate-700 font-bold" : "text-slate-400"}`}>
                      특정 알러지를 화면에서 실시간 체크하여 메뉴를 필터링합니다.
                    </span>
                  </button>

                  <button
                    onClick={() => setAllergyMode("none")}
                    className={`text-left p-3.5 rounded-2xl border-2 text-xs flex flex-col space-y-1 transition-all ${
                      allergyMode === "none"
                        ? "bg-slate-100 border-slate-300 text-slate-700 shadow-sm"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-600"
                    }`}
                    id="allergy-mode-none"
                  >
                    <span className="font-black flex items-center gap-1.5 text-slate-600">
                      <UserX className="w-4 h-4" />
                      필터링 없음 (급식 정보만 조회)
                    </span>
                  </button>
                </div>
              </div>

            </div>

            {/* Right/Bottom Area: Meal Information & Highlights Display (Lg: 8 columns) */}
            <div className="lg:col-span-8 flex flex-col space-y-6">
              
              {/* Date Header Title */}
              <div className="bg-white rounded-3xl border-2 border-vibrant-lightyellow shadow-sm p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display font-black text-2xl text-vibrant-dark tracking-tight">
                    {formatDateToKorean(currentDate)}
                  </h2>
                  <p className="text-xs text-slate-500 font-bold mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-vibrant-coral font-black bg-vibrant-lightred border border-vibrant-borderred px-2.5 py-0.5 rounded-md">
                      {selectedSchool ? selectedSchool.schoolName : "학교가 선택되지 않음"}
                    </span>
                    의 급식 정보
                  </p>
                </div>

                {/* Meal Type switcher Tabs (1: Breakfast, 2: Lunch, 3: Dinner) */}
                <div className="flex bg-slate-100 p-1.5 rounded-xl border-2 border-slate-200 w-full md:w-auto shrink-0">
                  <button
                    onClick={() => setSelectedMealCode("1")}
                    className={`flex-1 md:flex-none py-1.5 px-4 rounded-lg text-xs font-black transition-all ${
                      selectedMealCode === "1" ? "bg-vibrant-yellow text-vibrant-dark border border-vibrant-dark shadow-xs" : "text-slate-500 hover:text-slate-800"
                    }`}
                    id="meal-tab-breakfast"
                  >
                    조식
                  </button>
                  <button
                    onClick={() => setSelectedMealCode("2")}
                    className={`flex-1 md:flex-none py-1.5 px-4 rounded-lg text-xs font-black transition-all ${
                      selectedMealCode === "2" ? "bg-vibrant-yellow text-vibrant-dark border border-vibrant-dark shadow-xs" : "text-slate-500 hover:text-slate-800"
                    }`}
                    id="meal-tab-lunch"
                  >
                    중식
                  </button>
                  <button
                    onClick={() => setSelectedMealCode("3")}
                    className={`flex-1 md:flex-none py-1.5 px-4 rounded-lg text-xs font-black transition-all ${
                      selectedMealCode === "3" ? "bg-vibrant-yellow text-vibrant-dark border border-vibrant-dark shadow-xs" : "text-slate-500 hover:text-slate-800"
                    }`}
                    id="meal-tab-dinner"
                  >
                    석식
                  </button>
                </div>
              </div>

              {/* Advanced Interactive Selector details for active allergy mode */}
              <AnimatePresence mode="wait">
                {allergyMode === "manual" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-white border-2 border-vibrant-lightyellow rounded-3xl p-5 shadow-sm space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-2.5 gap-2">
                      <div className="flex items-center gap-1.5 text-vibrant-coral">
                        <Check className="w-4 h-4 font-black" />
                        <h4 className="font-display font-black text-vibrant-dark text-sm">실시간 대조할 알러지 품목 선택 (수동)</h4>
                      </div>
                      {manualAllergies.length > 0 && (
                        <button
                          onClick={() => setManualAllergies([])}
                          className="text-[10px] text-slate-500 hover:text-slate-800 font-bold border-2 border-slate-200 px-2 py-1 rounded-lg"
                        >
                          전체 선택해제
                        </button>
                      )}
                    </div>

                    {/* Standard 19 Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-1.5">
                      {ALLERGY_LIST.map((item) => {
                        const isChecked = manualAllergies.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setManualAllergies(prev =>
                                isChecked ? prev.filter(id => id !== item.id) : [...prev, item.id]
                              );
                            }}
                            className={`px-2 py-1.5 rounded-lg border-2 text-left text-[11px] font-bold transition-all truncate flex items-center justify-between ${
                              isChecked
                                ? "bg-vibrant-coral border-vibrant-dark text-white shadow-xs animate-pulse"
                                : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            <span>{item.id}. {item.name}</span>
                            {isChecked && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom word checker text field */}
                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      <label className="text-[11px] text-slate-500 font-bold block">
                        개별 맞춤 단어 수동 입력 (알러지 번호 외 추가로 단어 검색, 쉼표 구분)
                      </label>
                      <input
                        type="text"
                        placeholder="예: 시금치, 치즈, 카레, 딸기"
                        value={manualCustomWordsInput}
                        onChange={(e) => setManualCustomWordsInput(e.target.value)}
                        className="bg-slate-50 border-2 border-slate-200 text-xs rounded-xl px-3 py-2 w-full focus:outline-hidden focus:border-vibrant-turquoise text-slate-800"
                        id="manual-custom-words-input"
                      />
                    </div>
                  </motion.div>
                )}

                {allergyMode === "student" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-white border-2 border-vibrant-lightyellow rounded-3xl p-5 shadow-sm space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 text-vibrant-coral">
                        <UserCheck className="w-4 h-4" />
                        <h4 className="font-display font-black text-vibrant-dark text-sm">대조할 학생 선택</h4>
                      </div>
                      
                      {students.length > 0 ? (
                        <select
                          value={selectedStudentId}
                          onChange={(e) => setSelectedStudentId(e.target.value)}
                          className="bg-slate-50 border-2 border-slate-200 text-xs rounded-xl px-3 py-1.5 focus:outline-hidden focus:border-vibrant-turquoise font-bold text-slate-700"
                          id="student-select"
                        >
                          {students.map(s => (
                            <option key={s.id} value={s.id}>
                              {s.grade ? `${s.grade}학년 ` : ""}{s.classNumber ? `${s.classNumber}반 ` : ""}{s.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-vibrant-coral font-bold">
                          등록된 학생이 없습니다. [학생 및 알러지 관리] 탭에서 등록해주세요!
                        </span>
                      )}
                    </div>

                    {/* Active selected student allergy info breakdown */}
                    {students.length > 0 && selectedStudentId && (() => {
                      const activeSt = students.find(s => s.id === selectedStudentId);
                      if (!activeSt) return null;
                      const hasStandard = activeSt.allergies.length > 0;
                      const hasCustom = activeSt.notes.trim() !== "";

                      return (
                        <div className="bg-[#FFFCEB] rounded-2xl p-3.5 border-2 border-vibrant-lightyellow text-xs space-y-2">
                          <p className="font-bold text-vibrant-dark">
                            <strong>{activeSt.name}</strong> 학생의 알러지 프로필:
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {activeSt.allergies.map(id => (
                              <span key={id} className="bg-vibrant-lightred text-vibrant-coral border border-vibrant-borderred px-2.5 py-0.5 rounded-full font-black text-[10px]">
                                {id}. {ALLERGY_LIST.find(a => a.id === id)?.name}
                              </span>
                            ))}
                            {activeSt.notes.split(/[,/]+/).map(w => w.trim()).filter(w => w !== "").map((word, idx) => (
                              <span key={idx} className="bg-[#FFEBB7] text-amber-800 border border-vibrant-lightyellow px-2.5 py-0.5 rounded-full font-black text-[10px]">
                                단어: {word}
                              </span>
                            ))}
                            {!hasStandard && !hasCustom && (
                              <span className="text-slate-400 font-medium">등록된 알러지나 주의 식품이 없습니다.</span>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </motion.div>
                )}

                {allergyMode === "all_students" && students.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-white border-2 border-vibrant-lightyellow rounded-3xl p-5 shadow-sm"
                  >
                    <div className="flex items-center space-x-2 text-vibrant-coral mb-2">
                      <Users className="w-4 h-4" />
                      <h4 className="font-display font-black text-vibrant-dark text-sm">학급 위험 맵 활성화됨</h4>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed font-bold">
                      전체 학생 {students.length}명의 데이터가 자동 로드되어 급식 메뉴별로 정밀 대조됩니다. 알러지 유발 요소가 있는 메뉴와 해당 학생의 이름이 리스트 아래에 빨간색으로 함께 노출됩니다.
                    </p>
                    {hasAnyDishes && totalClassConflicts > 0 && (
                      <div className="bg-vibrant-lightred text-vibrant-coral rounded-xl p-3 mt-3 border-2 border-vibrant-borderred text-xs flex items-center justify-between">
                        <span className="font-black">오늘 급식 메뉴 전체에서 총 {totalClassConflicts}건의 알러지 충돌이 확인되었습니다!</span>
                        <span className="bg-vibrant-coral text-white text-[10px] py-0.5 px-2.5 rounded-full font-black animate-bounce">확인 필수</span>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Main Meals List Card */}
              <div className="bg-white rounded-[32px] sm:rounded-[40px] shadow-xl border-t-8 border-vibrant-turquoise overflow-hidden flex flex-col">
                
                {/* Secondary Info Header (Calorie & Nutrition) */}
                {currentMeal && (
                  <div className="bg-slate-50 border-b-2 border-slate-150 p-4 sm:px-6 flex flex-wrap gap-4 items-center justify-between text-xs text-slate-500 font-bold font-mono">
                    <div className="flex items-center space-x-2 text-slate-700 bg-white border-2 border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs">
                      <span className="text-vibrant-coral font-black">칼로리:</span>
                      <span className="font-black">{currentMeal.calorieInfo || "정보 없음"}</span>
                    </div>
                    
                    {currentMeal.originInfo && (
                      <div className="text-[11px] text-slate-500 font-sans max-w-md truncate" title={currentMeal.originInfo}>
                        <span className="text-slate-800 font-black">원산지:</span> {currentMeal.originInfo}
                      </div>
                    )}
                  </div>
                )}

                {/* State: No school selected */}
                {!selectedSchool && (
                  <div className="py-20 text-center px-4 space-y-3">
                    <SchoolIcon className="w-16 h-16 text-slate-200 mx-auto stroke-1" />
                    <h3 className="font-display font-black text-lg text-slate-800">조회할 학교를 검색하고 선택해주세요</h3>
                    <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                      나이스(NEIS) 교육부 API에서 실시간으로 오늘의 학교 급식 정보를 로드하고 알러지 유발 식품을 대조해 줍니다.
                    </p>
                  </div>
                )}

                {/* State: Loading Meals */}
                {selectedSchool && isLoadingMeals && (
                  <div className="py-24 text-center px-4 space-y-4">
                    <RefreshCw className="w-10 h-10 text-vibrant-turquoise mx-auto animate-spin" />
                    <h4 className="text-sm font-black text-slate-700">급식 데이터를 가져오고 있습니다...</h4>
                    <p className="text-xs text-slate-400">오픈 API 실시간 대조 진행 중</p>
                  </div>
                )}

                {/* State: Error loading */}
                {selectedSchool && !isLoadingMeals && mealError && (
                  <div className="py-20 text-center px-4 space-y-3">
                    <AlertTriangle className="w-12 h-12 text-vibrant-coral mx-auto stroke-1 animate-bounce" />
                    <h3 className="font-display font-black text-base text-red-800">에러가 발생했습니다</h3>
                    <p className="text-sm text-slate-500 max-w-md mx-auto bg-slate-50 p-3 rounded-lg border-2 border-slate-200 font-mono">
                      {mealError}
                    </p>
                    <button
                      onClick={() => setCurrentDate(new Date(currentDate))}
                      className="bg-vibrant-lightred text-vibrant-coral text-xs px-4 py-2 rounded-xl border border-vibrant-borderred font-black"
                    >
                      다시 시도
                    </button>
                  </div>
                )}

                {/* State: Empty Meal message */}
                {selectedSchool && !isLoadingMeals && !mealError && !hasAnyDishes && (
                  <div className="py-20 text-center px-4 space-y-3">
                    <CalendarIcon className="w-12 h-12 text-vibrant-yellow mx-auto stroke-1" />
                    <h3 className="font-display font-black text-base text-slate-800">오늘의 급식이 없습니다</h3>
                    <p className="text-sm text-slate-500 max-w-sm mx-auto">
                      {mealApiMessage || "주말, 방학 또는 미등록 일자입니다. 다른 날짜를 선택하여 확인해보세요."}
                    </p>
                    <div className="flex justify-center gap-2 pt-2">
                      <button
                        onClick={handlePrevDay}
                        className="bg-slate-100 border-2 border-slate-200 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl transition-all"
                      >
                        이전일 보기
                      </button>
                      <button
                        onClick={handleNextDay}
                        className="bg-slate-100 border-2 border-slate-200 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl transition-all"
                      >
                        다음일 보기
                      </button>
                    </div>
                  </div>
                )}

                {/* State: List items */}
                {selectedSchool && !isLoadingMeals && !mealError && hasAnyDishes && (
                  <div className="divide-y-2 divide-slate-150">
                    <div className="bg-[#FFFCEB] p-4 px-6 border-b-2 border-vibrant-lightyellow text-xs flex items-center justify-between text-vibrant-dark font-bold">
                      <span>🍽️ 전체 {parsedDishes.length}종의 상세 요리가 등록되어 있습니다.</span>
                      <span className="text-[10px] text-vibrant-dark font-black bg-white border-2 border-vibrant-lightyellow rounded-md py-0.5 px-2">
                        {currentMeal?.mealName || "식사"}
                      </span>
                    </div>

                    <div className="p-4 sm:p-6 space-y-4">
                      {parsedDishes.map((dish, idx) => {
                        const isRisk = dish.isMatch || dish.isClassRisk;

                        return (
                          <motion.div
                            key={idx}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.04 }}
                            className={`p-4 rounded-2xl border-2 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                              isRisk
                                ? "bg-vibrant-lightred border-vibrant-coral shadow-xs"
                                : "bg-slate-50 border-slate-200"
                            }`}
                          >
                            {/* Left part: Dish name & its specific allergens info */}
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <span className={`text-sm font-black tracking-tight ${isRisk ? "text-vibrant-coral" : "text-vibrant-dark"}`}>
                                  {dish.cleanName}
                                </span>
                                
                                {dish.allergyIds.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {dish.allergyIds.map(id => {
                                      const matchedInSt = dish.matchedAllergyIds.includes(id);
                                      return (
                                        <span 
                                          key={id} 
                                          className={`text-[9px] px-1.5 py-0.5 rounded-sm font-black ${
                                            matchedInSt
                                              ? "bg-vibrant-coral text-white animate-pulse"
                                              : "bg-slate-200 text-slate-600"
                                          }`}
                                          title={ALLERGY_LIST.find(a => a.id === id)?.name || ""}
                                        >
                                          {id}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>

                              {/* Warnings description based on display mode */}
                              {allergyMode === "manual" && dish.isMatch && (
                                <p className="text-xs text-vibrant-coral font-bold flex items-center gap-1.5">
                                  <AlertTriangle className="w-3.5 h-3.5 animate-bounce" />
                                  주의 알러지 유발: {[
                                    ...getAllergyNamesByIds(dish.matchedAllergyIds),
                                    ...dish.matchedWords
                                  ].join(", ")}
                                </p>
                              )}

                              {allergyMode === "student" && dish.isMatch && (
                                <p className="text-xs text-vibrant-coral font-bold flex items-center gap-1.5">
                                  <AlertTriangle className="w-3.5 h-3.5 animate-bounce" />
                                  {students.find(s => s.id === selectedStudentId)?.name} 학생 섭취 주의: {[
                                    ...getAllergyNamesByIds(dish.matchedAllergyIds),
                                    ...dish.matchedWords
                                  ].join(", ")}
                                </p>
                              )}

                              {allergyMode === "all_students" && dish.isClassRisk && (
                                <div className="space-y-1.5 pt-1.5 border-t border-red-100">
                                  <span className="text-[10px] text-vibrant-coral font-black uppercase block tracking-wider">
                                    ⚠️ 학급 급식 제한 필요 학생 명단:
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {dish.studentAlerts.map((alert, i) => (
                                      <span key={i} className="bg-white border border-vibrant-borderred text-vibrant-coral text-[10px] px-2 py-0.5 rounded-md font-bold">
                                        {alert.studentName} ({alert.matchedAllergies.join(", ")})
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Right part: Neutral sign */}
                            {!isRisk && (
                              <div className="hidden md:flex items-center space-x-1.5 text-xs text-emerald-800 bg-[#E8F8F5] border border-emerald-300 px-3 py-1.5 rounded-xl font-bold shrink-0">
                                <Check className="w-3.5 h-3.5" />
                                <span>섭취 안전</span>
                              </div>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Nutrition details panel */}
              {currentMeal && currentMeal.nutritionInfo && (
                <div className="bg-white rounded-3xl border-2 border-vibrant-lightyellow shadow-sm p-5 space-y-2">
                  <h4 className="text-xs text-slate-800 font-bold flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-vibrant-turquoise" />
                    영양 성분 정보 (1회 제공량 기준)
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed font-mono whitespace-pre-line bg-slate-50 p-4 rounded-2xl border-2 border-slate-200 font-bold">
                    {currentMeal.nutritionInfo.replace(/ \/ /g, "\n")}
                  </p>
                </div>
              )}

            </div>
          </div>
        )}

        {/* Tab 2: STUDENTS & ALLERGIES */}
        {activeTab === "students" && (
          <div className="flex flex-col space-y-6">
            
            {/* Action Bar (Upload, Template, Add new) */}
            <div className="bg-white rounded-3xl border-2 border-vibrant-lightyellow shadow-sm p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="space-y-1">
                <h3 className="font-display font-black text-vibrant-dark text-base">학생 알러지 명단 업로드 & 관리</h3>
                <p className="text-xs text-slate-500 font-bold">
                  아래에서 엑셀 서식을 다운로드 받아 학급 명단을 한번에 벌크 등록하거나 학생을 개별 추가하세요.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <button
                  onClick={downloadAllergyExcelTemplate}
                  className="bg-slate-100 border-2 border-slate-200 hover:bg-slate-200 text-slate-700 font-black text-xs py-2 px-4 rounded-xl transition-all flex items-center gap-1.5 w-full sm:w-auto justify-center shadow-xs"
                  id="excel-download-btn"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>엑셀 양식 다운로드</span>
                </button>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-[#E8F8F5] border-2 border-emerald-300 hover:bg-emerald-100 text-emerald-800 font-black text-xs py-2 px-4 rounded-xl transition-all flex items-center gap-1.5 w-full sm:w-auto justify-center shadow-xs"
                  id="excel-upload-btn"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>엑셀 명단 업로드</span>
                </button>
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  ref={fileInputRef}
                  onChange={handleExcelUpload}
                  className="hidden"
                />

                <button
                  onClick={handleAddNewStudent}
                  className="bg-vibrant-turquoise hover:brightness-105 text-white font-black text-xs py-2.5 px-4 rounded-xl transition-all flex items-center gap-1.5 w-full sm:w-auto justify-center shadow-md"
                  id="add-student-btn"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>학생 개별 등록</span>
                </button>
              </div>
            </div>

            {/* Upload Notification banners */}
            {uploadSuccessMessage && (
              <div className="bg-[#E8F8F5] border-2 border-emerald-300 rounded-2xl p-4 text-xs text-emerald-800 flex items-center justify-between shadow-sm">
                <div className="flex items-center space-x-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-bold">{uploadSuccessMessage}</span>
                </div>
                <button onClick={() => setUploadSuccessMessage("")} className="text-emerald-500 hover:text-emerald-850">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {uploadErrorMessage && (
              <div className="bg-vibrant-lightred border-2 border-vibrant-borderred rounded-2xl p-4 text-xs text-vibrant-coral flex items-center justify-between shadow-sm">
                <div className="flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-vibrant-coral shrink-0 animate-bounce" />
                  <span className="font-bold">{uploadErrorMessage}</span>
                </div>
                <button onClick={() => setUploadErrorMessage("")} className="text-vibrant-coral hover:brightness-90">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Split screen: Student editing modal (when editing) vs Searchable Database List */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* Form panel for student (Full width or left column if editing active) */}
              <AnimatePresence>
                {editingStudent && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="lg:col-span-5 bg-white border-2 border-vibrant-lightyellow rounded-3xl shadow-md p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-slate-150 pb-3">
                      <h4 className="font-display font-black text-vibrant-dark text-sm">
                        {editingStudent.id ? "학생 정보 수정" : "새로운 학생 등록"}
                      </h4>
                      <button
                        onClick={() => setEditingStudent(null)}
                        className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <form onSubmit={handleSaveStudent} className="space-y-4">
                      {studentError && (
                        <p className="text-xs text-vibrant-coral font-bold bg-vibrant-lightred p-2.5 rounded-xl border-2 border-vibrant-borderred flex items-center gap-1.5 animate-pulse">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {studentError}
                        </p>
                      )}

                      <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] text-vibrant-coral font-black uppercase">이름*</label>
                          <input
                            type="text"
                            required
                            placeholder="이름"
                            value={editingStudent.name || ""}
                            onChange={(e) => setEditingStudent(p => ({ ...p, name: e.target.value }))}
                            className="bg-slate-50 border-2 border-slate-200 text-xs rounded-xl px-2.5 py-2 w-full focus:outline-hidden focus:border-vibrant-turquoise text-slate-800 font-bold"
                            id="form-student-name"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-vibrant-coral font-black uppercase">학년 (숫자)</label>
                          <input
                            type="text"
                            placeholder="예: 3"
                            value={editingStudent.grade || ""}
                            onChange={(e) => setEditingStudent(p => ({ ...p, grade: e.target.value }))}
                            className="bg-slate-50 border-2 border-slate-200 text-xs rounded-xl px-2.5 py-2 w-full focus:outline-hidden focus:border-vibrant-turquoise text-slate-800 font-bold"
                            id="form-student-grade"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-vibrant-coral font-black uppercase">반 (숫자)</label>
                          <input
                            type="text"
                            placeholder="예: 1"
                            value={editingStudent.classNumber || ""}
                            onChange={(e) => setEditingStudent(p => ({ ...p, classNumber: e.target.value }))}
                            className="bg-slate-50 border-2 border-slate-200 text-xs rounded-xl px-2.5 py-2 w-full focus:outline-hidden focus:border-vibrant-turquoise text-slate-800 font-bold"
                            id="form-student-class"
                          />
                        </div>
                      </div>

                      {/* Checklist grid for the standard 19 allergies */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-slate-500 font-extrabold uppercase block">
                          기본 19대 의무 알러지 물질 선택
                        </label>
                        <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-3 max-h-56 overflow-y-auto grid grid-cols-2 gap-1.5">
                          {ALLERGY_LIST.map((item) => {
                            const isChecked = studentFormAllergies.includes(item.id);
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => toggleAllergyInForm(item.id)}
                                className={`px-2 py-1.5 rounded-lg border-2 text-left text-[11px] transition-all truncate flex items-center justify-between ${
                                  isChecked
                                    ? "bg-vibrant-lightred border-vibrant-coral text-vibrant-coral font-black"
                                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100 font-bold"
                                }`}
                              >
                                <span>{item.id}. {item.name}</span>
                                {isChecked && <Check className="w-3.5 h-3.5 text-vibrant-coral font-black" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Custom Words Field */}
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-500 font-extrabold uppercase block">
                          개별 단어 알러지 지정 (기본 19가지 외 식단 키워드 직접 입력, 쉼표 구분)
                        </label>
                        <input
                          type="text"
                          placeholder="예: 시금치, 치즈, 감자, 오이"
                          value={studentFormCustomWords}
                          onChange={(e) => setStudentFormCustomWords(e.target.value)}
                          className="bg-slate-50 border-2 border-slate-200 text-xs rounded-xl px-3 py-2 w-full focus:outline-hidden focus:border-vibrant-turquoise text-slate-800 font-bold"
                          id="form-student-custom-words"
                        />
                        <p className="text-[10px] text-slate-400">
                          *급식 반찬 한글 이름에 포함된 단어를 스캔하여 일치 시 빨간색 경고를 표시해 줍니다.
                        </p>
                      </div>

                      {/* Control buttons */}
                      <div className="flex justify-end gap-2 pt-2 border-t border-slate-150">
                        <button
                          type="button"
                          onClick={() => setEditingStudent(null)}
                          className="bg-slate-100 border-2 border-slate-200 text-slate-600 hover:bg-slate-200 text-xs font-black py-2 px-4 rounded-xl transition-all"
                        >
                          취소
                        </button>
                        <button
                          type="submit"
                          className="bg-vibrant-turquoise text-white hover:brightness-105 text-xs font-black py-2 px-4 rounded-xl transition-all shadow-md"
                          id="form-student-submit-btn"
                        >
                          저장 완료
                        </button>
                      </div>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Searchable Database List */}
              <div className={`${editingStudent ? "lg:col-span-7" : "lg:col-span-12"} bg-white rounded-3xl border-2 border-vibrant-lightyellow shadow-sm overflow-hidden flex flex-col`}>
                
                {/* Search Bar header */}
                <div className="p-4 sm:px-6 bg-[#FFFCEB] border-b-2 border-vibrant-lightyellow flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="relative w-full sm:w-64">
                    <input
                      type="text"
                      placeholder="등록 학생 이름/학년/메모 검색"
                      value={studentSearchQuery}
                      onChange={(e) => setStudentSearchQuery(e.target.value)}
                      className="bg-white border-2 border-slate-200 text-xs rounded-xl pl-9 pr-3 py-2 w-full focus:outline-hidden focus:border-vibrant-turquoise text-slate-800 font-bold"
                      id="student-list-search-input"
                    />
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  </div>
                  
                  <span className="text-xs text-vibrant-dark font-black text-right">
                    검색 결과: {filteredStudents.length}명 / 전체 {students.length}명
                  </span>
                </div>

                {/* Database Table */}
                {filteredStudents.length === 0 ? (
                  <div className="py-20 text-center px-4 space-y-3">
                    <Users className="w-12 h-12 text-slate-200 mx-auto stroke-1" />
                    <h4 className="font-display font-black text-sm text-slate-800">등록된 학생이 없거나 일치하지 않습니다</h4>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                      오른쪽 위의 [학생 개별 등록] 버튼을 누르거나 [엑셀 명단 업로드]를 이용해 학급 데이터를 가득 채워주세요.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#FFFCEB] border-b-2 border-vibrant-lightyellow text-[11px] font-black text-vibrant-dark tracking-wider">
                          <th className="py-3 px-4">학년 / 반</th>
                          <th className="py-3 px-4">이름</th>
                          <th className="py-3 px-4">의무 알러지 유발 번호</th>
                          <th className="py-3 px-4">개별 주의 단어</th>
                          <th className="py-3 px-4 text-right">관리</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredStudents.map((student) => {
                          const hasAllergies = student.allergies.length > 0;
                          const hasCustomWords = student.notes.trim() !== "";
                          
                          return (
                            <tr key={student.id} className="hover:bg-[#FFFCEB]/10 transition-colors">
                              <td className="py-3.5 px-4 font-mono font-bold text-slate-500">
                                {student.grade ? `${student.grade}학년` : "-"} {student.classNumber ? `${student.classNumber}반` : "-"}
                              </td>
                              <td className="py-3.5 px-4 font-black text-slate-800">
                                {student.name}
                              </td>
                              <td className="py-3.5 px-4">
                                {hasAllergies ? (
                                  <div className="flex flex-wrap gap-1">
                                    {student.allergies.map(id => (
                                      <span 
                                        key={id} 
                                        className="bg-vibrant-lightred text-vibrant-coral border border-vibrant-borderred text-[10px] px-2 py-0.5 rounded-full font-black shadow-3xs"
                                        title={ALLERGY_LIST.find(a => a.id === id)?.name || ""}
                                      >
                                        {id}.{ALLERGY_LIST.find(a => a.id === id)?.name}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 font-bold">-</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-slate-600 font-bold">
                                {hasCustomWords ? (
                                  <div className="flex flex-wrap gap-1">
                                    {student.notes.split(/[,/]+/).map(w => w.trim()).filter(w => w !== "").map((word, i) => (
                                      <span key={i} className="bg-[#FFEBB7] text-amber-800 border border-vibrant-lightyellow text-[10px] px-2 py-0.5 rounded-full font-black shadow-3xs">
                                        {word}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 font-normal">-</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right space-x-1 shrink-0">
                                <button
                                  onClick={() => handleEditStudentClick(student)}
                                  className="p-1 text-slate-400 hover:text-vibrant-turquoise rounded transition-colors inline-flex items-center"
                                  title="수정"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteStudent(student.id)}
                                  className="p-1 text-slate-400 hover:text-vibrant-coral rounded transition-colors inline-flex items-center"
                                  title="삭제"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

      </main>

      {/* Footer copyright */}
      <footer className="bg-white border-t-2 border-slate-150 mt-12 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-xs text-slate-400 space-y-2">
          <p>© 2026 교육부 나이스 공공 API 연동 급식 및 안전 관리 서비스</p>
          <div className="flex justify-center space-x-4">
            <a href="https://open.neis.go.kr" target="_blank" rel="noreferrer" className="hover:text-slate-600 underline font-bold">
              교육청 NEIS 대외 개방 사이트
            </a>
            <span>•</span>
            <span className="text-[10px] bg-slate-100 text-slate-500 py-0.5 px-2 rounded-full font-bold">
              v1.0.0
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
