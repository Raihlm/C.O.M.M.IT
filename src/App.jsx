import React, { useState, useEffect } from 'react';
import { Calendar, Clock, BookOpen, TrendingUp, Target, Play, Pause, RotateCcw, Plus, X, Award, Brain, DollarSign, Cpu, Database, Coins, LineChart, CheckCircle2, Circle, Edit3, Trash2, Filter, Search, ChevronRight, Star, User, Settings, Home, Activity, Shield, Leaf, Wifi, UserCheck, Users } from 'lucide-react';

const COMMIT = () => {
  // State Management
  const [currentView, setCurrentView] = useState('dashboard');
  const [tasks, setTasks] = useState([
    { id: 1, title: 'Review Algoritma & Struktur Data', subject: 'Informatika', priority: 'high', completed: false, dueDate: '2025-06-20', timeSpent: 120 },
    { id: 2, title: 'Latihan Soal Kalkulus', subject: 'Matematika', priority: 'medium', completed: true, dueDate: '2025-06-18', timeSpent: 90 },
    { id: 3, title: 'Project Dicoding Android', subject: 'Programming', priority: 'high', completed: false, dueDate: '2025-06-25', timeSpent: 180 }
  ]);
  
  const [timer, setTimer] = useState({ minutes: 25, seconds: 0, isRunning: false, currentTask: null });
  const [studyStreak, setStudyStreak] = useState(7);
  const [totalStudyTime, setTotalStudyTime] = useState(1240); // in minutes
  
  // Module Learning Data
  const [modules] = useState([
    {
      id: 1,
      title: 'Artificial Intelligence Fundamentals',
      category: 'AI',
      difficulty: 'Intermediate',
      duration: '45 min',
      progress: 0,
      icon: Brain,
      color: 'from-purple-500 to-indigo-600',
      description: 'Memahami konsep dasar AI, machine learning, dan deep learning',
      topics: ['Introduction to AI', 'Machine Learning Basics', 'Neural Networks', 'Applications in Industry']
    },
    {
      id: 2,
      title: 'Blockchain Technology & Cryptocurrency',
      category: 'Blockchain',
      difficulty: 'Advanced',
      duration: '60 min',
      progress: 30,
      icon: Coins,
      color: 'from-yellow-400 to-orange-500',
      description: 'Teknologi blockchain, smart contracts, dan ekosistem cryptocurrency',
      topics: ['Blockchain Fundamentals', 'Smart Contracts', 'DeFi Protocols', 'Investment Strategies']
    },
    {
      id: 3,
      title: 'Data Science & Analytics',
      category: 'Data Science',
      difficulty: 'Intermediate',
      duration: '50 min',
      progress: 65,
      icon: Database,
      color: 'from-blue-500 to-cyan-600',
      description: 'Analisis data, statistik, dan visualisasi untuk pengambilan keputusan',
      topics: ['Data Collection', 'Statistical Analysis', 'Data Visualization', 'Predictive Modeling']
    },
    {
      id: 4,
      title: 'Financial Literacy & Investment',
      category: 'Finance',
      difficulty: 'Beginner',
      duration: '40 min',
      progress: 15,
      icon: DollarSign,
      color: 'from-green-500 to-emerald-600',
      description: 'Literasi keuangan, investasi, dan manajemen portofolio',
      topics: ['Personal Finance', 'Investment Basics', 'Portfolio Management', 'Risk Assessment']
    },
    {
      id: 5,
      title: 'Modern Software Engineering',
      category: 'Software Engineering',
      difficulty: 'Advanced',
      duration: '55 min',
      progress: 80,
      icon: Cpu,
      color: 'from-red-500 to-pink-600',
      description: 'Metodologi pengembangan software modern dan best practices',
      topics: ['Agile Methodologies', 'DevOps Practices', 'System Design', 'Code Quality']
    },
    {
      id: 6,
      title: 'Digital Technology Trends',
      category: 'Technology',
      difficulty: 'Intermediate',
      duration: '35 min',
      progress: 45,
      icon: LineChart,
      color: 'from-teal-500 to-blue-600',
      description: 'Tren teknologi terkini dan dampaknya terhadap industri',
      topics: ['Emerging Technologies', 'Digital Transformation', 'IoT & Edge Computing', 'Future Predictions']
    },
    {
      id: 7,
      title: 'Cybersecurity Essentials',
      category: 'Cybersecurity',
      difficulty: 'Intermediate',
      duration: '50 min',
      progress: 20,
      icon: Shield,
      color: 'from-gray-500 to-gray-700',
      description: 'Dasar-dasar keamanan siber, ancaman, dan mitigasi risiko',
      topics: ['Cyber Threats', 'Network Security', 'Data Protection', 'Incident Response']
    },
    {
      id: 8,
      tittle: 'web Development with React',
      category: 'Web Development',
      difficulty: 'Beginner',
      duration: '30 min',
      progress: 10,
      icon: BookOpen,
      color: 'from-indigo-500 to-purple-600',
      description: 'Belajar dasar-dasar pengembangan web menggunakan React.js',
      topics: ['Introduction to React', 'Components and Props', 'State Management', 'Building a Simple App']

      
    },
    {
      id: 9,
      title: 'Cloud Computing Fundamentals',
      category: 'Cloud Computing',
      difficulty: 'Intermediate',
      duration: '45 min',
      progress  : 25,
      icon: Cpu,
      color: 'from-blue-600 to-cyan-500',
      description: 'Memahami konsep dasar cloud computing, layanan, dan arsitektur',
      topics: ['Cloud Service Models', 'Deployment Models', 'Cloud Security', 'Cost Management']
    },
    {
      id: 10,
      title: 'Economics & Business Strategy',
      category: 'Economics',
      difficulty: 'Advanced',
      duration: '60 min',
      progress: 40,
      icon: DollarSign,
      color: 'from-green-600 to-teal-500',
      description: 'Dasar-dasar ekonomi, analisis pasar, dan strategi bisnis',
      topics: ['Microeconomics', 'Macroeconomics', 'Market Analysis', 'Business Strategy']
    },
    {
      id: 11,
      title: 'Enterpreneurship',
      category: 'Business',
      difficulty: 'Beginner',
      duration: '50 min',
      progress: 30,
      icon: Target,
      color: 'from-yellow-500 to-orange-400',
      description: 'Memahami dasar-dasar kewirausahaan, inovasi, dan manajemen bisnis',
      topics: ['Entrepreneurial Mindset', 'Business Planning', 'Funding Strategies', 'Growth Hacking']
    },
    {
      id: 12,
      title: 'Psychology & Human Behavior',
      category: 'Psychology',
      difficulty: 'Intermediate',
      duration: '55 min',
      progress: 70,
      icon: Brain,
      color: 'from-purple-500 to-pink-500',
      description: 'Dasar-dasar psikologi, perilaku manusia, dan aplikasinya dalam kehidupan sehari-hari',
      topics: ['Introduction to Psychology', 'Cognitive Psychology', 'Behavioral Psychology', 'Social Psychology']
    },
    {
      id: 13,
      title: 'Humans Biologics',
      category: 'Biology',
      difficulty: 'Beginner',
      duration: '40 min',
      progress: 20,
      icon: Cpu,
      color: 'from-green-500 to-emerald-400',
      description: 'Memahami dasar-dasar biologi manusia, sistem organ, dan fungsi tubuh',
      topics: ['Human Anatomy', 'Physiology Basics', 'Cell Biology', 'Genetics']

    },
    {
      id: 14,
      title: 'Environmental Science',
      category: 'Environment',
      difficulty: 'Intermediate',
      duration  : '50 min',
      progress: 35,
      icon  : Database,
      color: 'from-blue-500 to-cyan-400',
      description: 'Dasar-dasar ilmu lingkungan, ekosistem, dan keberlanjutan',
      topics: ['Ecosystem Basics', 'Biodiversity', 'Environmental Issues', 'Sustainability Practices']
    },
    {
      id: 15,
      title: 'Digital Marketing Strategies',
      category: 'Marketing',
      difficulty: 'Advanced',
      duration: '60 min',
      progress: 50,
      icon: Target,
      color: 'from-orange-500 to-yellow-400',
      description: 'Strategi pemasaran digital, SEO, dan media sosial',
      topics: ['Digital Marketing Fundamentals', 'SEO Techniques', 'Social Media Marketing', 'Content Strategy']
    },
    {
      id: 16,
      title: 'Creative Writing & Storytelling',
      category: 'Writing',
      difficulty: 'Beginner',
      duration  : '45 min',
      progress  : 15,
      icon: Edit3,
      color: 'from-pink-500 to-red-400',
      description: 'Dasar-dasar penulisan kreatif, teknik bercerita, dan pengembangan karakter',
      topics: ['Introduction to Creative Writing', 'Story Structure', 'Character Development', 'Writing Exercises']
    },
    {
      id: 17,
      title: 'Public Speaking & Communication',
      category: 'Communication',
      difficulty: 'Intermediate',
      duration: '50 min',
      progress: 30,
      icon: User,
      color: 'from-purple-500 to-indigo-400',
      description: 'Keterampilan berbicara di depan umum, komunikasi efektif, dan presentasi',
      topics: ['Public Speaking Basics', 'Effective Communication', 'Presentation Skills', 'Audience Engagement']

    },
    {
      id: 18,
      title: 'Excercise , Healthy lifestyle , Nutrition And Martial Arts',
      category: 'Fit',
      difficulty: 'Beginner',
      duration: '60 min',
      progress  : 10,
      icon  : Cpu,
      color: 'from-green-500 to-emerald-400',
      description: 'Memahami pentingnya olahraga, gaya hidup sehat, nutrisi, dan seni bela diri',
      topics: ['Exercise Fundamentals', 'Healthy Eating Habits', 'Martial Arts Basics', 'Mental Well-being']
    },
    {
      id: 19,
      title: 'Artificial Intelligence in Education',
      category: 'AI',
      difficulty: 'Intermediate',
      duration: '55 min',
      progress: 25,
      icon  : Brain,  
      color: 'from-blue-500 to-cyan-400',
      description : 'Penerapan AI dalam pendidikan, personalisasi pembelajaran, dan analisis data siswa',
      topics: ['AI in Education', 'Personalized Learning', 'Data Analytics in Education', 'Future of EdTech']
    },
    {
      id: 20,
      title: 'Cultural Studies & Global Perspectives',
      category: 'Culture',
      difficulty: 'Beginner',
      duration: '45 min',
      progress: 20,
      icon: BookOpen,
      color: 'from-purple-500 to-pink-400',
      description: 'Studi budaya, perspektif global, dan dampak sosial',
      topics: ['Cultural Diversity', 'Globalization Effects', 'Social Issues', 'Cultural Heritage']

    },
    {
      id: 21,
      title: 'Ethics & Philosophy',
      category: 'Philosophy',
      difficulty: 'Intermediate',
      duration: '50 min',
      progress: 30,
      icon: Brain,
      color: 'from-gray-500 to-gray-600',
      description : 'Dasar-dasar etika, filsafat, dan pemikiran kritis',
      topics: ['Introduction to Ethics', 'Philosophical Theories', 'Critical Thinking', 'Ethical Dilemmas']

    },
    {
      id: 22,
      title: 'History & Civilization',
      difficulty: 'Medium',
      duration: '60 min',
      progress: 40,
      icon  : BookOpen,
      color: 'from-blue-600 to-cyan-500',
      description: 'Sejarah peradaban manusia, perkembangan budaya, dan peristiwa penting',
      topics: ['Ancient Civilizations', 'Medieval History', 'Modern Era', 'Cultural Evolution']

    },
    {
      id: 23,
      title: 'Artificial Intelligence in Healthcare',
      category: 'AI',
      difficulty: 'Advanced',
      duration: '65 min',
      progress: 50,
      icon: Cpu,
      color: 'from-green-500 to-emerald-600',
      description: 'Penerapan AI dalam bidang kesehatan, diagnosis, dan perawatan pasien',
      topics: ['AI in Healthcare', 'Medical Imaging', 'Predictive Analytics', 'Patient Care Automation']
    },
    {
      id: 24,
      title: 'Artificial Intelligence in Business',
      category: 'AI',
      difficulty  : 'Intermediate',
      duration: '55 min',
      progress: 35,
      icon: DollarSign,
      color: 'from-yellow-500 to-orange-600',
      description: 'Penerapan AI dalam bisnis, analisis data, dan pengambilan keputusan',
      topics: ['AI in Business', 'Data-Driven Decision Making', 'Automation in Business Processes', 'AI Ethics in Business']
    },
    {
      id: 25,
      title: 'Artificial Intelligence in Art & Creativity',
      category: 'AI',
      difficulty: 'Beginner',
      duration: '50 min',
      progress: 20, 
      icon: Edit3,
      color: 'from-purple-500 to-pink-500',
      description: 'Penerapan AI dalam seni, desain, dan kreativitas',
      topics: ['AI in Art', 'Generative Design', 'Creative AI Tools', 'Future of AI in Creativity']
    },
    {
      id: 26,
      title: 'Artificial Intelligence in Robotics',
      category: 'AI',
      difficulty: 'Advanced',
      duration: '70 min',
      progress: 45,
      icon: Cpu,
      color: 'from-blue-600 to-cyan-600',
      description: 'Penerapan AI dalam robotika, otomatisasi, dan sistem cerdas',
      topics: ['AI in Robotics', 'Autonomous Systems', 'Robot Perception', 'Human-Robot Interaction']

    },
    {
      id: 27,
      title: 'Physics & Engineering Fundamentals',
      category: 'Physics',
      difficulty: 'Intermediate',
      duration: '60 min',
      progress  : 30,
      icon: Cpu,
      color: 'from-green-500 to-emerald-500',
      description: 'Dasar-dasar fisika, prinsip rekayasa, dan aplikasi teknologi',
      topics: ['Classical Mechanics', 'Electromagnetism', 'Thermodynamics', 'Engineering Principles']
    },
    {
      id: 28,
      title: 'Chemistry & Materials Science',
      category: 'Chemistry',
      difficulty: 'Intermediate',
      duration: '55 min',
      progress: 25,
      icon: Cpu,
      color: 'from-blue-500 to-cyan-500',
      description: 'Dasar-dasar kimia, ilmu material, dan aplikasinya dalam teknologi',
      topics: ['Chemical Reactions', 'Materials Properties', 'Nanotechnology', 'Applications in Industry']
    },
    {
      id: 29,
      title: 'Mathematics & Statistics',
      category: 'Mathematics',
      difficulty: 'Intermediate',
      duration  : '55 min',
      progress: 30,
      icon: BookOpen,
      color: 'from-purple-500 to-pink-500',
      description: 'Dasar-dasar matematika, statistik, dan aplikasinya dalam ilmu komputer',
      topics: ['Algebra Basics', 'Calculus Fundamentals', 'Probability and Statistics', 'Mathematical Modeling']
    },
    {
      id: 30,
      title: 'Logical Fundamental, Algorithm and Implementation',
      category: 'Programming',
      difficulty: 'Intermediate',
      duration: '50 min',
      progress: 25,
      icon: Cpu,
      color : 'from-blue-500 to-cyan-400',
      description: 'Dasar-dasar logika, algoritma, dan implementasi dalam pemrograman',
      topics  : ['Logic Fundamentals', 'Algorithm Design', 'Data Structures', 'Implementation Techniques']

    },
    {
      id: 31,
      title:'Calculus & Advanced Mathematics',
      category: 'Mathematics',
      difficulty: 'Advanced',
      duration: '65 min',
      progress: 55,
      icon: BookOpen,
      color: 'from-purple-500 to-pink-600',
      description: 'Konsep kalkulus, analisis matematis, dan aplikasinya dalam ilmu komputer, dilengkapi dengan penjelasan yang bisa diimplementasikan di kehidupan nyata',
      topics: ['Differential Calculus', 'Integral Calculus', 'Multivariable Calculus', 'Applications in Computer Science & Real Life']
    },
    {
      id: 32,
      title: 'Quantum Computing',
      category: 'Quantum Computing',
      difficulty: 'Advanced',
      duration: '70 min',
      progress: 40,
      icon: Cpu,
      color: 'from-blue-600 to-indigo-500',
      description: 'Memahami dasar-dasar komputasi kuantum, qubit, dan algoritma kuantum',
      topics: ['Introduction to Quantum Computing', 'Qubits and Quantum Gates', 'Quantum Algorithms', 'Applications in Cryptography']

    },
    {
      id: 33,
      title: 'Artificial Intelligence in Natural Language Processing',
      category: 'AI',
      difficulty: 'Intermediate', 
      duration: '60 min',
      progress  : 30,
      icon: Cpu,
      color: 'from-teal-500 to-blue-600',
      description: 'Penerapan AI dalam pemrosesan bahasa alami, analisis teks, dan chatbot',
      topics: ['NLP Fundamentals', 'Text Analysis', 'Chatbot Development', 'Sentiment Analysis']
    },
    {
      id: 34,
      title: 'Artificial Intelligence in Computer Vision',
      category: 'AI',
      difficulty: 'Intermediate',
      duration: '60 min',
      progress: 30,
      icon: Cpu,
      color: 'from-teal-500 to-blue-500',
      description: 'Penerapan AI dalam pengolahan citra, pengenalan wajah, dan visi komputer',
      topics: ['AI in Computer Vision', 'Image Recognition', 'Object Detection', 'Applications in Industry']
    },
    {
      id: 35,
      title: 'Artificial Intelligence in Autonomous Systems',
      category: 'AI',
      difficulty  : 'Advanced',
      duration: '75 min',
      progress: 50,
      icon: Cpu,
      color: 'from-green-600 to-teal-500',
      description: 'Penerapan AI dalam sistem otonom, kendaraan otonom, dan robotika',
      topics  : ['AI in Autonomous Systems', 'Self-Driving Cars', 'Robotics and Automation', 'Ethical Considerations in Autonomous AI']
    },
    {
      id: 36,
      title: 'Artificial General Intelligence & Artificial Super Intelligence',
      category: 'AI',
      difficulty: 'Advanced',
      duration: '80 min',
      progress: 30,
      icon: Brain,
      color: 'from-purple-600 to-indigo-500',
      description: 'Memahami konsep kecerdasan umum buatan (AGI) dan kecerdasan super buatan (ASI), tantangan etis, dan implikasi masa depan',
      topics: ['Introduction to AGI', 'Challenges in AGI Development', 'Ethical Considerations', 'Future of ASI']
    },
    {
      id: 37,
      title: 'Renewable Resources',
      category: 'Environment',
      difficulty: 'Intermediate',
      duration: '50 min',
      progress: 20,
      icon: Leaf,
      color: 'from-green-600 to-teal-500',
      description: 'Memahami sumber daya terbarukan, teknologi energi bersih, dan keberlanjutan lingkungan',
      topics: ['Types of Renewable Resources', 'Solar and Wind Energy', 'Sustainable Practices', 'Future of Renewable Energy']
    },
    {
      id: 38,
      title: 'Computer Network',
      category: 'Networking',
      difficulty  : 'Intermediate',
      duration  : '55 min',
      progress: 25,
      icon: Wifi,
      color: 'from-blue-500 to-cyan-400',
      description: 'Dasar-dasar jaringan komputer, protokol, dan keamanan jaringan',
      topics: ['Network Fundamentals', 'TCP/IP Protocol Suite', 'Network Security', 'Wireless Networking']
    },
    {
      id: 39,
      title: 'Life Skills & Personal Development',
      category: 'Personal Development',
      difficulty: 'Beginner',
      duration: '45 min',
      progress: 15,
      icon: UserCheck,
      color: 'from-purple-500 to-pink-400',
      description: 'Keterampilan hidup, pengembangan diri, dan manajemen waktu',
      topics: ['Time Management', 'Goal Setting', 'Emotional Intelligence', 'Stress Management']
    },
    {
      id: 40,
      title: 'Management & Leadership',
      category: 'Business',
      difficulty: 'Intermediate',
      duration: '60 min',
      progress  : 35,
      icon: Users,
      color: 'from-orange-500 to-yellow-400',
      description: 'Dasar-dasar manajemen, kepemimpinan, dan pengembangan tim',
      topics: ['Management Principles', 'Leadership Styles', 'Team Dynamics', 'Conflict Resolution']
    }
  ]);

  const [selectedModule, setSelectedModule] = useState(null);
  const [studyHistory, setStudyHistory] = useState([
    { date: '2025-06-12', modules: 2, totalTime: 95, score: 85 },
    { date: '2025-06-11', modules: 1, totalTime: 60, score: 92 },
    { date: '2025-06-10', modules: 3, totalTime: 120, score: 78 },
    { date: '2025-06-09', modules: 1, totalTime: 45, score: 88 },
    { date: '2025-06-08', modules: 2, totalTime: 85, score: 90 }
  ]);

  // Timer Effect
  useEffect(() => {
    let interval = null;
    if (timer.isRunning) {
      interval = setInterval(() => {
        setTimer(prev => {
          if (prev.seconds === 0) {
            if (prev.minutes === 0) {
              return { ...prev, isRunning: false };
            }
            return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
          }
          return { ...prev, seconds: prev.seconds - 1 };
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timer.isRunning]);

  // Components
  const StatCard = ({ title, value, icon: Icon, trend, color = "text-blue-600" }) => (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all duration-300">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-xl ${color === "text-blue-600" ? "bg-blue-100" : color === "text-green-600" ? "bg-green-100" : color === "text-purple-600" ? "bg-purple-100" : "bg-orange-100"}`}>
          <Icon className={`w-6 h-6 ${color}`} />
        </div>
        {trend && <span className="text-sm text-green-600 font-medium">+{trend}%</span>}
      </div>
      <h3 className="text-2xl font-bold text-gray-900 mb-1">{value}</h3>
      <p className="text-gray-600 text-sm">{title}</p>
    </div>
  );

  const ModuleCard = ({ module, onClick }) => {
    const IconComponent = module.icon;
    return (
      <div 
        onClick={() => onClick(module)}
        className="group bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 cursor-pointer"
      >
        <div className={`w-12 h-12 rounded-xl bg-gradient-to-r ${module.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
          <IconComponent className="w-6 h-6 text-white" />
        </div>
        
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
            {module.category}
          </span>
          <span className="text-xs text-gray-500">{module.duration}</span>
        </div>
        
        <h3 className="font-bold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors">
          {module.title}
        </h3>
        <p className="text-gray-600 text-sm mb-4">{module.description}</p>
        
        <div className="flex items-center justify-between mb-3">
          <span className={`text-xs px-2 py-1 rounded-full ${
            module.difficulty === 'Beginner' ? 'bg-green-100 text-green-700' :
            module.difficulty === 'Intermediate' ? 'bg-yellow-100 text-yellow-700' :
            'bg-red-100 text-red-700'
          }`}>
            {module.difficulty}
          </span>
          <span className="text-xs text-gray-500">{module.progress}% Complete</span>
        </div>
        
        <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
          <div 
            className={`h-2 rounded-full bg-gradient-to-r ${module.color} transition-all duration-500`}
            style={{ width: `${module.progress}%` }}
          ></div>
        </div>
        
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-1">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-4 h-4 text-yellow-400 fill-current" />
            ))}
          </div>
          <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-blue-600 transition-colors" />
        </div>
      </div>
    );
  };

  const TaskItem = ({ task, onToggle, onDelete }) => (
    <div className="flex items-center space-x-3 p-4 bg-white rounded-xl border border-gray-100 hover:shadow-sm transition-all">
      <button onClick={() => onToggle(task.id)} className="flex-shrink-0">
        {task.completed ? 
          <CheckCircle2 className="w-5 h-5 text-green-600" /> : 
          <Circle className="w-5 h-5 text-gray-400 hover:text-blue-600" />
        }
      </button>
      <div className="flex-1 min-w-0">
        <h4 className={`font-medium ${task.completed ? 'line-through text-gray-500' : 'text-gray-900'}`}>
          {task.title}
        </h4>
        <div className="flex items-center space-x-4 mt-1">
          <span className="text-sm text-gray-500">{task.subject}</span>
          <span className={`text-xs px-2 py-1 rounded-full ${
            task.priority === 'high' ? 'bg-red-100 text-red-700' :
            task.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
            'bg-green-100 text-green-700'
          }`}>
            {task.priority}
          </span>
          <span className="text-sm text-gray-500">{task.dueDate}</span>
        </div>
      </div>
      <button onClick={() => onDelete(task.id)} className="text-gray-400 hover:text-red-600">
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );

  const PomodoroTimer = () => (
    <div className="bg-gradient-to-br from-blue-50 to-indigo-100 rounded-2xl p-6">
      <h3 className="font-bold text-gray-900 mb-4 flex items-center">
        <Clock className="w-5 h-5 mr-2 text-blue-600" />
        Pomodoro Timer
      </h3>
      <div className="text-center">
        <div className="text-4xl font-mono font-bold text-gray-900 mb-4">
          {String(timer.minutes).padStart(2, '0')}:{String(timer.seconds).padStart(2, '0')}
        </div>
        <div className="flex justify-center space-x-2">
          <button
            onClick={() => setTimer(prev => ({ ...prev, isRunning: !prev.isRunning }))}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              timer.isRunning 
                ? 'bg-red-600 hover:bg-red-700 text-white' 
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {timer.isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setTimer({ minutes: 25, seconds: 0, isRunning: false, currentTask: null })}
            className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-medium transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  // Main Render Functions
  const renderDashboard = () => (
    <div className="space-y-8">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Study Streak" value={`${studyStreak} days`} icon={Award} trend={12} color="text-blue-600" />
        <StatCard title="Total Study Time" value={`${Math.floor(totalStudyTime/60)}h ${totalStudyTime%60}m`} icon={Clock} trend={8} color="text-green-600" />
        <StatCard title="Modules Completed" value="12" icon={BookOpen} trend={25} color="text-purple-600" />
        <StatCard title="Tasks Completed" value="45" icon={Target} trend={15} color="text-orange-600" />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Today's Tasks</h2>
          <div className="space-y-3">
            {tasks.slice(0, 3).map(task => (
              <TaskItem 
                key={task.id} 
                task={task} 
                onToggle={(id) => setTasks(prev => prev.map(t => t.id === id ? {...t, completed: !t.completed} : t))}
                onDelete={(id) => setTasks(prev => prev.filter(t => t.id !== id))}
              />
            ))}
          </div>
        </div>
        <PomodoroTimer />
      </div>

      {/* Featured Modules */}
      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">Featured Learning Modules</h2>
          <button 
            onClick={() => setCurrentView('modules')}
            className="text-blue-600 hover:text-blue-700 font-medium text-sm flex items-center"
          >
            View All <ChevronRight className="w-4 h-4 ml-1" />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules.slice(0, 3).map(module => (
            <ModuleCard key={module.id} module={module} onClick={setSelectedModule} />
          ))}
        </div>
      </div>
    </div>
  );

  const renderModules = () => (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Learning Modules</h1>
        <div className="flex items-center space-x-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input 
              type="text" 
              placeholder="Search modules..."
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
            <Filter className="w-4 h-4" />
            <span>Filter</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {modules.map(module => (
          <ModuleCard key={module.id} module={module} onClick={setSelectedModule} />
        ))}
      </div>
    </div>
  );

  const renderAnalytics = () => (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-900">Performance Analytics</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Weekly Average" value="6.2h" icon={TrendingUp} trend={18} color="text-blue-600" />
        <StatCard title="Best Streak" value="14 days" icon={Award} color="text-green-600" />
        <StatCard title="Avg Score" value="87%" icon={Target} trend={5} color="text-purple-600" />
        <StatCard title="Modules/Week" value="4.5" icon={BookOpen} trend={22} color="text-orange-600" />
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <h2 className="text-xl font-bold text-gray-900 mb-6">Study History</h2>
        <div className="space-y-4">
          {studyHistory.map((day, index) => (
            <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
              <div>
                <h4 className="font-medium text-gray-900">{day.date}</h4>
                <p className="text-sm text-gray-600">{day.modules} modules completed</p>
              </div>
              <div className="text-right">
                <p className="font-medium text-gray-900">{day.totalTime} min</p>
                <p className="text-sm text-green-600">Score: {day.score}%</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderModuleDetail = () => {
    if (!selectedModule) return null;
    
    const IconComponent = selectedModule.icon;
    return (
      <div className="space-y-8">
        <button 
          onClick={() => setSelectedModule(null)}
          className="flex items-center text-blue-600 hover:text-blue-700 font-medium"
        >
          ← Back to Modules
        </button>
        
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
          <div className="flex items-start space-x-6 mb-8">
            <div className={`w-16 h-16 rounded-2xl bg-gradient-to-r ${selectedModule.color} flex items-center justify-center`}>
              <IconComponent className="w-8 h-8 text-white" />
            </div>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900 mb-2">{selectedModule.title}</h1>
              <p className="text-gray-600 mb-4">{selectedModule.description}</p>
              <div className="flex items-center space-x-4">
                <span className={`text-xs px-3 py-1 rounded-full ${
                  selectedModule.difficulty === 'Beginner' ? 'bg-green-100 text-green-700' :
                  selectedModule.difficulty === 'Intermediate' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-red-100 text-red-700'
                }`}>
                  {selectedModule.difficulty}
                </span>
                <span className="text-sm text-gray-500">{selectedModule.duration}</span>
                <span className="text-sm text-gray-500">{selectedModule.progress}% Complete</span>
              </div>
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Learning Topics</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedModule.topics.map((topic, index) => (
                <div key={index} className="flex items-center space-x-3 p-4 bg-gray-50 rounded-xl">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <span className="text-blue-600 font-medium text-sm">{index + 1}</span>
                  </div>
                  <span className="text-gray-900 font-medium">{topic}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <button className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors">
              Start Learning
            </button>
            <button className="px-6 py-3 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl font-medium transition-colors">
              Save for Later
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Navigation
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'modules', label: 'Learning Modules', icon: BookOpen },
    { id: 'analytics', label: 'Analytics', icon: Activity },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                <span className="text-white font-bold text-lg">C</span>
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">C.O.M.M.IT</h1>
                <p className="text-xs text-gray-500">Comprehensive Management & Learning</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm font-medium text-gray-900">Selamat Belajar!</p>
                <p className="text-xs text-gray-500">Semester 4 Student</p>
              </div>
              <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
                <User className="w-4 h-4 text-white" />
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex space-x-8">
          {/* Sidebar */}
          <div className="w-64 bg-white rounded-2xl p-6 shadow-sm border border-gray-100 h-fit">
            <nav className="space-y-2">
              {navItems.map(item => {
                const IconComponent = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setCurrentView(item.id);
                      setSelectedModule(null);
                    }}
                    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-left transition-colors ${
                      currentView === item.id 
                        ? 'bg-blue-50 text-blue-600 font-medium' 
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    <IconComponent className="w-5 h-5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Main Content */}
          <div className="flex-1">
            {selectedModule ? renderModuleDetail() :
             currentView === 'dashboard' ? renderDashboard() :
             currentView === 'modules' ? renderModules() :
             currentView === 'analytics' ? renderAnalytics() :
             <div className="text-center py-12">
               <p className="text-gray-500">Coming Soon...</p>
             </div>
            }
          </div>
        </div>
      </div>
    </div>
  );
};

export default COMMIT;