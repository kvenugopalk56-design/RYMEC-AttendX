export interface VtuSubjectDef {
  code: string;
  name: string;
  branch: 'CSE' | 'ISE' | 'AIDS' | 'ECE' | 'EEE' | 'MECH' | 'CIVIL';
  semester: number;
  credits: number;
  scheme: string;
}

export const VTU_BRANCHES: Array<{ code: VtuSubjectDef['branch']; name: string; building: string }> = [
  { code: 'CSE', name: 'Computer Science & Engineering', building: 'Aryabhatta Block' },
  { code: 'ISE', name: 'Information Science & Engineering', building: 'Turing Wing' },
  { code: 'AIDS', name: 'Artificial Intelligence & Data Science', building: 'Ramanujan AI Center' },
  { code: 'ECE', name: 'Electronics & Communication Engineering', building: 'Visvesvaraya Block' },
  { code: 'EEE', name: 'Electrical & Electronics Engineering', building: 'Tesla Block' },
  { code: 'MECH', name: 'Mechanical Engineering', building: 'Kalam Workshop Block' },
  { code: 'CIVIL', name: 'Civil Engineering', building: 'Sir M.V. Structural Block' },
];

export const VTU_SECTIONS = ['A', 'B', 'C', 'D'];

export const VTU_SUBJECTS: VtuSubjectDef[] = [
  // ==========================================
  // SEMESTER 1 & 2 (VTU 2022 SCHEME - FIRST YEAR CYCLES)
  // ==========================================
  // CSE Sem 1 & 2
  { code: 'BMATS101', name: 'Mathematics-I for CSE Stream', branch: 'CSE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYS102', name: 'Applied Physics for CSE Stream', branch: 'CSE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPOPS103', name: 'Principles of Programming Using C', branch: 'CSE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESCK104A', name: 'Introduction to Civil Engineering', branch: 'CSE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPLCK105B', name: 'Introduction to Python Programming', branch: 'CSE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BENGK106', name: 'Communicative English', branch: 'CSE', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BMATS201', name: 'Mathematics-II for CSE Stream', branch: 'CSE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHES202', name: 'Applied Chemistry for CSE Stream', branch: 'CSE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203', name: 'Computer-Aided Engineering Drawing', branch: 'CSE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESCK204C', name: 'Introduction to Electronics Engineering', branch: 'CSE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BETCK205H', name: 'Introduction to Internet of Things (IoT)', branch: 'CSE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPWSK206', name: 'Professional Writing Skills in English', branch: 'CSE', semester: 2, credits: 1, scheme: 'VTU 2022' },

  // ISE Sem 1 & 2
  { code: 'BMATS101-IS', name: 'Mathematics-I for CSE/ISE Stream', branch: 'ISE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYS102-IS', name: 'Applied Physics for CSE/ISE Stream', branch: 'ISE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPOPS103-IS', name: 'Principles of Programming Using C', branch: 'ISE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPLCK105A', name: 'Introduction to Web Programming', branch: 'ISE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BMATS201-IS', name: 'Mathematics-II for CSE/ISE Stream', branch: 'ISE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHES202-IS', name: 'Applied Chemistry for CSE/ISE Stream', branch: 'ISE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203-IS', name: 'Computer-Aided Engineering Drawing', branch: 'ISE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPLCK205B', name: 'Introduction to Python Programming', branch: 'ISE', semester: 2, credits: 3, scheme: 'VTU 2022' },

  // AIDS Sem 1 & 2
  { code: 'BMATS101-AI', name: 'Mathematics-I for AI & Data Science', branch: 'AIDS', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYS102-AI', name: 'Applied Physics for AI Stream', branch: 'AIDS', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPOPS103-AI', name: 'Principles of Programming Using C', branch: 'AIDS', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BETCK105E', name: 'Renewable Energy Sources & AI', branch: 'AIDS', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BMATS201-AI', name: 'Mathematics-II for AI & Data Science', branch: 'AIDS', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHES202-AI', name: 'Applied Chemistry for AI Stream', branch: 'AIDS', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203-AI', name: 'Computer-Aided Engineering Drawing', branch: 'AIDS', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPLCK205B-AI', name: 'Introduction to Python Programming', branch: 'AIDS', semester: 2, credits: 3, scheme: 'VTU 2022' },

  // ECE Sem 1 & 2
  { code: 'BMATE101', name: 'Mathematics-I for ECE/EEE Stream', branch: 'ECE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYE102', name: 'Applied Physics for ECE/EEE Stream', branch: 'ECE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK104C', name: 'Introduction to Electronics Engineering', branch: 'ECE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BMATE201', name: 'Mathematics-II for ECE/EEE Stream', branch: 'ECE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHEE202', name: 'Applied Chemistry for ECE/EEE Stream', branch: 'ECE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK204B', name: 'Introduction to Electrical Engineering', branch: 'ECE', semester: 2, credits: 3, scheme: 'VTU 2022' },

  // EEE Sem 1 & 2
  { code: 'BMATE101-EE', name: 'Mathematics-I for EEE Stream', branch: 'EEE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYE102-EE', name: 'Applied Physics for EEE Stream', branch: 'EEE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK104B', name: 'Introduction to Electrical Engineering', branch: 'EEE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BMATE201-EE', name: 'Mathematics-II for EEE Stream', branch: 'EEE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHEE202-EE', name: 'Applied Chemistry for EEE Stream', branch: 'EEE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK204D', name: 'Introduction to Mechanical Engineering', branch: 'EEE', semester: 2, credits: 3, scheme: 'VTU 2022' },

  // MECH Sem 1 & 2
  { code: 'BMATM101', name: 'Mathematics-I for Mechanical Engineering', branch: 'MECH', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYM102', name: 'Applied Physics for Mechanical Stream', branch: 'MECH', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK104D', name: 'Introduction to Mechanical Engineering', branch: 'MECH', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BMATM201', name: 'Mathematics-II for Mechanical Engineering', branch: 'MECH', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHEM202', name: 'Applied Chemistry for Mechanical Stream', branch: 'MECH', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203-ME', name: 'Computer-Aided Engineering Drawing', branch: 'MECH', semester: 2, credits: 3, scheme: 'VTU 2022' },

  // CIVIL Sem 1 & 2
  { code: 'BMATC101', name: 'Mathematics-I for Civil Engineering', branch: 'CIVIL', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYC102', name: 'Applied Physics for Civil Stream', branch: 'CIVIL', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK104A-CV', name: 'Introduction to Civil Engineering', branch: 'CIVIL', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BMATC201', name: 'Mathematics-II for Civil Engineering', branch: 'CIVIL', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHEC202', name: 'Applied Chemistry for Civil Stream', branch: 'CIVIL', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203-CV', name: 'Computer-Aided Engineering Drawing', branch: 'CIVIL', semester: 2, credits: 3, scheme: 'VTU 2022' },

  // ==========================================
  // CSE (COMPUTER SCIENCE & ENGINEERING) SEM 3 - 8 (VTU 2022 SCHEME)
  // ==========================================
  { code: 'BCS301', name: 'Mathematics for Computer Science', branch: 'CSE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS302', name: 'Digital Design & Computer Organization', branch: 'CSE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS303', name: 'Operating Systems', branch: 'CSE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS304', name: 'Data Structures and Applications', branch: 'CSE', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCSL305', name: 'Data Structures Laboratory', branch: 'CSE', semester: 3, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCS306A', name: 'Object Oriented Programming with Java', branch: 'CSE', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCS401', name: 'Analysis & Design of Algorithms', branch: 'CSE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCS402', name: 'Microcontrollers', branch: 'CSE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS403', name: 'Database Management Systems', branch: 'CSE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCSL404', name: 'Analysis & Design of Algorithms Lab', branch: 'CSE', semester: 4, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCS405A', name: 'Discrete Mathematical Structures', branch: 'CSE', semester: 4, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCS501', name: 'Software Engineering & Project Management', branch: 'CSE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS502', name: 'Computer Networks', branch: 'CSE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS503', name: 'Theory of Computation', branch: 'CSE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCSL504', name: 'Web Technology Lab', branch: 'CSE', semester: 5, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCS515B', name: 'Artificial Intelligence', branch: 'CSE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCS586', name: 'Mini Project', branch: 'CSE', semester: 5, credits: 2, scheme: 'VTU 2022' },

  { code: 'BCS601', name: 'Cloud Computing', branch: 'CSE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS602', name: 'Machine Learning', branch: 'CSE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS613A', name: 'Blockchain Technology', branch: 'CSE', semester: 6, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCSL606', name: 'Machine Learning Laboratory', branch: 'CSE', semester: 6, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCS685', name: 'Project Phase-I', branch: 'CSE', semester: 6, credits: 2, scheme: 'VTU 2022' },

  { code: 'BCS701', name: 'Internet of Things (IoT)', branch: 'CSE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS702', name: 'Parallel Computing', branch: 'CSE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS703', name: 'Cryptography & Network Security', branch: 'CSE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS786', name: 'Major Project Phase-II', branch: 'CSE', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BCS801', name: 'Technical Seminar', branch: 'CSE', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BCS802', name: 'Research / Industry Internship', branch: 'CSE', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // ==========================================
  // ISE (INFORMATION SCIENCE & ENGINEERING) SEM 3 - 8 (VTU 2022 SCHEME)
  // ==========================================
  { code: 'BCS301-IS', name: 'Mathematics for Information Science', branch: 'ISE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS302-IS', name: 'Digital Design & Computer Organization', branch: 'ISE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS303-IS', name: 'Operating Systems', branch: 'ISE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS304-IS', name: 'Data Structures & Applications', branch: 'ISE', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BIS306A', name: 'Object Oriented Programming with Java', branch: 'ISE', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCS401-IS', name: 'Analysis & Design of Algorithms', branch: 'ISE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCS402-IS', name: 'Microcontrollers', branch: 'ISE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS403-IS', name: 'Database Management Systems', branch: 'ISE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS405A', name: 'Discrete Mathematical Structures', branch: 'ISE', semester: 4, credits: 3, scheme: 'VTU 2022' },

  { code: 'BIS501', name: 'Software Engineering & Project Management', branch: 'ISE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS502', name: 'Computer Networks', branch: 'ISE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS503', name: 'Theory of Computation', branch: 'ISE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS515B', name: 'Data Mining & Warehousing', branch: 'ISE', semester: 5, credits: 3, scheme: 'VTU 2022' },

  { code: 'BIS601', name: 'Full Stack Development', branch: 'ISE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS602', name: 'Machine Learning', branch: 'ISE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS613D', name: 'Cloud Computing & Security', branch: 'ISE', semester: 6, credits: 3, scheme: 'VTU 2022' },

  { code: 'BIS701', name: 'Big Data Analytics', branch: 'ISE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS702', name: 'Information & Network Security', branch: 'ISE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS786', name: 'Major Project Phase-II', branch: 'ISE', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BIS801', name: 'Technical Seminar', branch: 'ISE', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BIS802', name: 'Industry Internship', branch: 'ISE', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // ==========================================
  // AIDS (AI & DATA SCIENCE) SEM 3 - 8 (VTU 2022 SCHEME)
  // ==========================================
  { code: 'BAD301', name: 'Mathematics for AI & Data Science', branch: 'AIDS', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD302', name: 'Digital Design & Computer Organization', branch: 'AIDS', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD303', name: 'Operating Systems', branch: 'AIDS', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD304', name: 'Data Structures & Applications', branch: 'AIDS', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BAD306B', name: 'Object Oriented Programming with Python', branch: 'AIDS', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BAD401', name: 'Analysis & Design of Algorithms', branch: 'AIDS', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BAD402', name: 'Artificial Intelligence', branch: 'AIDS', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD403', name: 'Database Management Systems', branch: 'AIDS', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD405A', name: 'Statistical Inference for Data Science', branch: 'AIDS', semester: 4, credits: 3, scheme: 'VTU 2022' },

  { code: 'BAD501', name: 'Software Engineering & Project Management', branch: 'AIDS', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD502', name: 'Computer Networks', branch: 'AIDS', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD503', name: 'Machine Learning', branch: 'AIDS', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD515A', name: 'Natural Language Processing', branch: 'AIDS', semester: 5, credits: 3, scheme: 'VTU 2022' },

  { code: 'BAD601', name: 'Deep Learning & Neural Networks', branch: 'AIDS', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD602', name: 'Big Data Analytics', branch: 'AIDS', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD613C', name: 'Generative AI & Large Language Models', branch: 'AIDS', semester: 6, credits: 3, scheme: 'VTU 2022' },

  { code: 'BAD701', name: 'Computer Vision & Image Processing', branch: 'AIDS', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD702', name: 'MLOps & Cloud Deployment', branch: 'AIDS', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BAD786', name: 'Major Project Phase-II', branch: 'AIDS', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BAD801', name: 'AI Ethics & Seminar', branch: 'AIDS', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BAD802', name: 'Industry Internship', branch: 'AIDS', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // ==========================================
  // ECE (ELECTRONICS & COMMUNICATION) SEM 3 - 8 (VTU 2022 SCHEME)
  // ==========================================
  { code: 'BMATEC301', name: 'Mathematics-III for ECE', branch: 'ECE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC302', name: 'Digital System Design using Verilog', branch: 'ECE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC303', name: 'Electronic Principles & Circuits', branch: 'ECE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC304', name: 'Network Analysis', branch: 'ECE', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEC306A', name: 'Electronic Instrumentation & Measurements', branch: 'ECE', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BEC401', name: 'Electromagnetics Theory', branch: 'ECE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEC402', name: 'Principles of Communication Systems', branch: 'ECE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC403', name: 'Control Systems', branch: 'ECE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC405A', name: 'Microcontrollers & Embedded C', branch: 'ECE', semester: 4, credits: 3, scheme: 'VTU 2022' },

  { code: 'BEC501', name: 'Technological Innovation & Entrepreneurship', branch: 'ECE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEC502', name: 'Digital Signal Processing', branch: 'ECE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC503', name: 'Digital Communication', branch: 'ECE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC515B', name: 'VLSI Design & Testing', branch: 'ECE', semester: 5, credits: 3, scheme: 'VTU 2022' },

  { code: 'BEC601', name: 'Embedded Systems & RTOS', branch: 'ECE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC602', name: 'Microwave Engineering & Antennas', branch: 'ECE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC613A', name: 'Optical & Satellite Communication', branch: 'ECE', semester: 6, credits: 3, scheme: 'VTU 2022' },

  { code: 'BEC701', name: 'Wireless & 5G Communication', branch: 'ECE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC702', name: 'IoT & Edge Hardware Systems', branch: 'ECE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC786', name: 'Major Project Phase-II', branch: 'ECE', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BEC801', name: 'Technical Seminar', branch: 'ECE', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BEC802', name: 'Industry Internship', branch: 'ECE', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // ==========================================
  // EEE (ELECTRICAL & ELECTRONICS) SEM 3 - 8 (VTU 2022 SCHEME)
  // ==========================================
  { code: 'BMATEE301', name: 'Mathematics-III for EEE', branch: 'EEE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE302', name: 'Electric Circuit Analysis', branch: 'EEE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE303', name: 'Analog Electronic Circuits', branch: 'EEE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE304', name: 'Transformers & Generators', branch: 'EEE', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEE306A', name: 'Digital Logic Circuits', branch: 'EEE', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BEE401', name: 'Electric Motors', branch: 'EEE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEE402', name: 'Transmission & Distribution', branch: 'EEE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE403', name: 'Microcontrollers', branch: 'EEE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE405B', name: 'Power Electronics', branch: 'EEE', semester: 4, credits: 3, scheme: 'VTU 2022' },

  { code: 'BEE501', name: 'Engineering Management & Economics', branch: 'EEE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEE502', name: 'Signals & Systems', branch: 'EEE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE503', name: 'Control Systems', branch: 'EEE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE515A', name: 'Renewable Energy Systems', branch: 'EEE', semester: 5, credits: 3, scheme: 'VTU 2022' },

  { code: 'BEE601', name: 'Power System Analysis', branch: 'EEE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE602', name: 'Switchgear & Protection', branch: 'EEE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE613B', name: 'Electric Vehicle Technology', branch: 'EEE', semester: 6, credits: 3, scheme: 'VTU 2022' },

  { code: 'BEE701', name: 'High Voltage Engineering', branch: 'EEE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE702', name: 'Smart Grid & Microgrids', branch: 'EEE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE786', name: 'Major Project Phase-II', branch: 'EEE', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BEE801', name: 'Technical Seminar', branch: 'EEE', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BEE802', name: 'Industry Internship', branch: 'EEE', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // ==========================================
  // MECH (MECHANICAL ENGINEERING) SEM 3 - 8 (VTU 2022 SCHEME)
  // ==========================================
  { code: 'BME301', name: 'Mechanics of Materials', branch: 'MECH', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME302', name: 'Manufacturing Process', branch: 'MECH', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME303', name: 'Material Science & Engineering Metallurgy', branch: 'MECH', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME304', name: 'Basic Thermodynamics', branch: 'MECH', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BME306A', name: 'Computer Aided Machine Drawing', branch: 'MECH', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BME401', name: 'Applied Thermodynamics', branch: 'MECH', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BME402', name: 'Machining Science & Metrology', branch: 'MECH', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME403', name: 'Fluid Mechanics', branch: 'MECH', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME405B', name: 'Kinematics of Machinery', branch: 'MECH', semester: 4, credits: 3, scheme: 'VTU 2022' },

  { code: 'BME501', name: 'Industrial Management & Entrepreneurship', branch: 'MECH', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BME502', name: 'Design of Machine Elements', branch: 'MECH', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME503', name: 'Heat Transfer', branch: 'MECH', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME515A', name: 'Finite Element Analysis', branch: 'MECH', semester: 5, credits: 3, scheme: 'VTU 2022' },

  { code: 'BME601', name: 'Dynamics of Machinery', branch: 'MECH', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME602', name: 'Turbomachinery', branch: 'MECH', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME613A', name: 'Mechatronics & Robotics', branch: 'MECH', semester: 6, credits: 3, scheme: 'VTU 2022' },

  { code: 'BME701', name: 'Control Engineering', branch: 'MECH', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME702', name: 'Additive Manufacturing & CAD/CAM', branch: 'MECH', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME786', name: 'Major Project Phase-II', branch: 'MECH', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BME801', name: 'Technical Seminar', branch: 'MECH', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BME802', name: 'Industry Internship', branch: 'MECH', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // ==========================================
  // CIVIL (CIVIL ENGINEERING) SEM 3 - 8 (VTU 2022 SCHEME)
  // ==========================================
  { code: 'BCV301', name: 'Strength of Materials', branch: 'CIVIL', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV302', name: 'Engineering Surveying & Geomatics', branch: 'CIVIL', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV303', name: 'Engineering Geology', branch: 'CIVIL', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV304', name: 'Fluid Mechanics & Hydraulics', branch: 'CIVIL', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCV306A', name: 'Building Materials & Construction', branch: 'CIVIL', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCV401', name: 'Analysis of Structures', branch: 'CIVIL', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCV402', name: 'Water Supply & Treatment Engineering', branch: 'CIVIL', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV403', name: 'Concrete Technology', branch: 'CIVIL', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV405A', name: 'Transportation Engineering', branch: 'CIVIL', semester: 4, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCV501', name: 'Construction Management & Entrepreneurship', branch: 'CIVIL', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCV502', name: 'Design of RC Structural Elements', branch: 'CIVIL', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV503', name: 'Geotechnical Engineering', branch: 'CIVIL', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV515B', name: 'Hydrology & Irrigation Engineering', branch: 'CIVIL', semester: 5, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCV601', name: 'Design of Steel Structural Elements', branch: 'CIVIL', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV602', name: 'Wastewater Engineering', branch: 'CIVIL', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV613A', name: 'Quantity Surveying & Estimation', branch: 'CIVIL', semester: 6, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCV701', name: 'Pre-stressed Concrete Structures', branch: 'CIVIL', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV702', name: 'Ground Improvement Techniques', branch: 'CIVIL', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV786', name: 'Major Project Phase-II', branch: 'CIVIL', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BCV801', name: 'Technical Seminar', branch: 'CIVIL', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BCV802', name: 'Industry Internship', branch: 'CIVIL', semester: 8, credits: 10, scheme: 'VTU 2022' },
];
