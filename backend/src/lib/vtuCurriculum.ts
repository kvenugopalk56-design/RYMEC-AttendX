export type VtuBranchCode = 'CSE' | 'ISE' | 'DS' | 'CYBER' | 'ECE' | 'EEE' | 'MECH' | 'CIVIL';

export interface VtuSubjectDef {
  code: string;
  name: string;
  branch: VtuBranchCode;
  semester: number;
  credits: number;
  scheme: string;
}

export const VTU_BRANCHES: Array<{ code: VtuBranchCode; name: string; building: string }> = [
  { code: 'CSE', name: 'Computer Science & Engineering', building: 'Aryabhatta Block' },
  { code: 'ISE', name: 'Information Science & Engineering', building: 'Turing Wing' },
  { code: 'DS', name: 'Data Science (CSE - Data Science)', building: 'Ramanujan Data Center' },
  { code: 'CYBER', name: 'Cyber Security (CSE - Cyber Security)', building: 'Shannon Security Lab' },
  { code: 'ECE', name: 'Electronics & Communication Engineering', building: 'Visvesvaraya Block' },
  { code: 'EEE', name: 'Electrical & Electronics Engineering', building: 'Tesla Block' },
  { code: 'MECH', name: 'Mechanical Engineering', building: 'Kalam Workshop Block' },
  { code: 'CIVIL', name: 'Civil Engineering', building: 'Sir M.V. Structural Block' },
];

export const VTU_SECTIONS = ['A', 'B', 'C', 'D'];

export const VTU_SUBJECTS: VtuSubjectDef[] = [
  // =====================================================================
  // SEMESTER 1 & 2 (VTU 2022 SCHEME — PHYSICS & CHEMISTRY CYCLES)
  // =====================================================================
  // CSE Sem 1 & 2
  { code: 'BMATS101', name: 'Mathematics-I for CSE Stream', branch: 'CSE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYS102', name: 'Applied Physics for CSE Stream', branch: 'CSE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPOPS103', name: 'Principles of Programming Using C', branch: 'CSE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESCK104A', name: 'Introduction to Civil Engineering', branch: 'CSE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPLCK105B', name: 'Introduction to Python Programming', branch: 'CSE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BENGK106', name: 'Communicative English', branch: 'CSE', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BICOK107', name: 'Indian Constitution', branch: 'CSE', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BIDTK158', name: 'Innovation and Design Thinking', branch: 'CSE', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BMATS201', name: 'Mathematics-II for CSE Stream', branch: 'CSE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHES202', name: 'Applied Chemistry for CSE Stream', branch: 'CSE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203', name: 'Computer-Aided Engineering Drawing', branch: 'CSE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESCK204C', name: 'Introduction to Electronics Engineering', branch: 'CSE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BETCK205H', name: 'Introduction to Internet of Things (IoT)', branch: 'CSE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPWSK206', name: 'Professional Writing Skills in English', branch: 'CSE', semester: 2, credits: 1, scheme: 'VTU 2022' },
  { code: 'BKSKK207', name: 'Samskrutika Kannada / Balake Kannada', branch: 'CSE', semester: 2, credits: 1, scheme: 'VTU 2022' },
  { code: 'BSFHK258', name: 'Scientific Foundations of Health', branch: 'CSE', semester: 2, credits: 1, scheme: 'VTU 2022' },

  // ISE Sem 1 & 2
  { code: 'BMATS101-IS', name: 'Mathematics-I for CSE/ISE Stream', branch: 'ISE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYS102-IS', name: 'Applied Physics for CSE/ISE Stream', branch: 'ISE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPOPS103-IS', name: 'Principles of Programming Using C', branch: 'ISE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPLCK105A', name: 'Introduction to Web Programming', branch: 'ISE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BENGK106-IS', name: 'Communicative English', branch: 'ISE', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BMATS201-IS', name: 'Mathematics-II for CSE/ISE Stream', branch: 'ISE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHES202-IS', name: 'Applied Chemistry for CSE/ISE Stream', branch: 'ISE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203-IS', name: 'Computer-Aided Engineering Drawing', branch: 'ISE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPLCK205B', name: 'Introduction to Python Programming', branch: 'ISE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPWSK206-IS', name: 'Professional Writing Skills in English', branch: 'ISE', semester: 2, credits: 1, scheme: 'VTU 2022' },

  // DS (Data Science) Sem 1 & 2
  { code: 'BMATS101-DS', name: 'Mathematics-I for CSE/DS Stream', branch: 'DS', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYS102-DS', name: 'Applied Physics for CSE/DS Stream', branch: 'DS', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPOPS103-DS', name: 'Principles of Programming Using C', branch: 'DS', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPLCK105B-DS', name: 'Introduction to Python Programming', branch: 'DS', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BENGK106-DS', name: 'Communicative English', branch: 'DS', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BMATS201-DS', name: 'Mathematics-II for CSE/DS Stream', branch: 'DS', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHES202-DS', name: 'Applied Chemistry for CSE/DS Stream', branch: 'DS', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203-DS', name: 'Computer-Aided Engineering Drawing', branch: 'DS', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BETCK205H-DS', name: 'Introduction to IoT & Smart Data', branch: 'DS', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPWSK206-DS', name: 'Professional Writing Skills in English', branch: 'DS', semester: 2, credits: 1, scheme: 'VTU 2022' },

  // CYBER (Cyber Security) Sem 1 & 2
  { code: 'BMATS101-CY', name: 'Mathematics-I for CSE/Cyber Stream', branch: 'CYBER', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYS102-CY', name: 'Applied Physics for CSE/Cyber Stream', branch: 'CYBER', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPOPS103-CY', name: 'Principles of Programming Using C', branch: 'CYBER', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BETCK105I', name: 'Introduction to Cyber Security', branch: 'CYBER', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BENGK106-CY', name: 'Communicative English', branch: 'CYBER', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BMATS201-CY', name: 'Mathematics-II for CSE/Cyber Stream', branch: 'CYBER', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHES202-CY', name: 'Applied Chemistry for CSE/Cyber Stream', branch: 'CYBER', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203-CY', name: 'Computer-Aided Engineering Drawing', branch: 'CYBER', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPLCK205B-CY', name: 'Introduction to Python Programming', branch: 'CYBER', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPWSK206-CY', name: 'Professional Writing Skills in English', branch: 'CYBER', semester: 2, credits: 1, scheme: 'VTU 2022' },

  // ECE Sem 1 & 2
  { code: 'BMATE101', name: 'Mathematics-I for ECE/EEE Stream', branch: 'ECE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYE102', name: 'Applied Physics for ECE/EEE Stream', branch: 'ECE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK104C', name: 'Introduction to Electronics Engineering', branch: 'ECE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPLCK105D', name: 'Introduction to C++ Programming', branch: 'ECE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BENGK106-EC', name: 'Communicative English', branch: 'ECE', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BMATE201', name: 'Mathematics-II for ECE/EEE Stream', branch: 'ECE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHEE202', name: 'Applied Chemistry for ECE/EEE Stream', branch: 'ECE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203-EC', name: 'Computer-Aided Engineering Drawing', branch: 'ECE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESCK204B', name: 'Introduction to Electrical Engineering', branch: 'ECE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPWSK206-EC', name: 'Professional Writing Skills in English', branch: 'ECE', semester: 2, credits: 1, scheme: 'VTU 2022' },

  // EEE Sem 1 & 2
  { code: 'BMATE101-EE', name: 'Mathematics-I for EEE Stream', branch: 'EEE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYE102-EE', name: 'Applied Physics for EEE Stream', branch: 'EEE', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK104B', name: 'Introduction to Electrical Engineering', branch: 'EEE', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BENGK106-EE', name: 'Communicative English', branch: 'EEE', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BMATE201-EE', name: 'Mathematics-II for EEE Stream', branch: 'EEE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHEE202-EE', name: 'Applied Chemistry for EEE Stream', branch: 'EEE', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK204D', name: 'Introduction to Mechanical Engineering', branch: 'EEE', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPWSK206-EE', name: 'Professional Writing Skills in English', branch: 'EEE', semester: 2, credits: 1, scheme: 'VTU 2022' },

  // MECH Sem 1 & 2
  { code: 'BMATM101', name: 'Mathematics-I for Mechanical Engineering', branch: 'MECH', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYM102', name: 'Applied Physics for Mechanical Stream', branch: 'MECH', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK104D', name: 'Introduction to Mechanical Engineering', branch: 'MECH', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BENGK106-ME', name: 'Communicative English', branch: 'MECH', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BMATM201', name: 'Mathematics-II for Mechanical Engineering', branch: 'MECH', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHEM202', name: 'Applied Chemistry for Mechanical Stream', branch: 'MECH', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203-ME', name: 'Computer-Aided Engineering Drawing', branch: 'MECH', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPWSK206-ME', name: 'Professional Writing Skills in English', branch: 'MECH', semester: 2, credits: 1, scheme: 'VTU 2022' },

  // CIVIL Sem 1 & 2
  { code: 'BMATC101', name: 'Mathematics-I for Civil Engineering', branch: 'CIVIL', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BPHYC102', name: 'Applied Physics for Civil Stream', branch: 'CIVIL', semester: 1, credits: 4, scheme: 'VTU 2022' },
  { code: 'BESCK104A-CV', name: 'Introduction to Civil Engineering', branch: 'CIVIL', semester: 1, credits: 3, scheme: 'VTU 2022' },
  { code: 'BENGK106-CV', name: 'Communicative English', branch: 'CIVIL', semester: 1, credits: 1, scheme: 'VTU 2022' },
  { code: 'BMATC201', name: 'Mathematics-II for Civil Engineering', branch: 'CIVIL', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCHEC202', name: 'Applied Chemistry for Civil Stream', branch: 'CIVIL', semester: 2, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCEDK203-CV', name: 'Computer-Aided Engineering Drawing', branch: 'CIVIL', semester: 2, credits: 3, scheme: 'VTU 2022' },
  { code: 'BPWSK206-CV', name: 'Professional Writing Skills in English', branch: 'CIVIL', semester: 2, credits: 1, scheme: 'VTU 2022' },

  // =====================================================================
  // CSE (COMPUTER SCIENCE & ENGINEERING) SEM 3 - 8 (VTU 2022 SCHEME)
  // =====================================================================
  { code: 'BCS301', name: 'Mathematics for Computer Science', branch: 'CSE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS302', name: 'Digital Design & Computer Organization', branch: 'CSE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS303', name: 'Operating Systems', branch: 'CSE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS304', name: 'Data Structures and Applications', branch: 'CSE', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCSL305', name: 'Data Structures Laboratory', branch: 'CSE', semester: 3, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCS306A', name: 'Object Oriented Programming with Java', branch: 'CSE', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCS358A', name: 'Data Analytics with Excel (AEC/SEC)', branch: 'CSE', semester: 3, credits: 1, scheme: 'VTU 2022' },

  { code: 'BCS401', name: 'Analysis & Design of Algorithms', branch: 'CSE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCS402', name: 'Microcontrollers', branch: 'CSE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS403', name: 'Database Management Systems', branch: 'CSE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCSL404', name: 'Analysis & Design of Algorithms Lab', branch: 'CSE', semester: 4, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCS405A', name: 'Discrete Mathematical Structures', branch: 'CSE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BUHK408', name: 'Universal Human Values Course', branch: 'CSE', semester: 4, credits: 1, scheme: 'VTU 2022' },

  { code: 'BCS501', name: 'Software Engineering & Project Management', branch: 'CSE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS502', name: 'Computer Networks', branch: 'CSE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS503', name: 'Theory of Computation', branch: 'CSE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCSL504', name: 'Web Technology Lab', branch: 'CSE', semester: 5, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCS515B', name: 'Artificial Intelligence', branch: 'CSE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BRMK557', name: 'Research Methodology and IPR', branch: 'CSE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESK508', name: 'Environmental Studies and E-Waste Management', branch: 'CSE', semester: 5, credits: 2, scheme: 'VTU 2022' },
  { code: 'BCS586', name: 'Mini Project', branch: 'CSE', semester: 5, credits: 2, scheme: 'VTU 2022' },

  { code: 'BCS601', name: 'Cloud Computing', branch: 'CSE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS602', name: 'Machine Learning', branch: 'CSE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS613A', name: 'Blockchain Technology', branch: 'CSE', semester: 6, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCS613B', name: 'Computer Vision', branch: 'CSE', semester: 6, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCSL606', name: 'Machine Learning Laboratory', branch: 'CSE', semester: 6, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCS685', name: 'Project Phase-I', branch: 'CSE', semester: 6, credits: 2, scheme: 'VTU 2022' },

  { code: 'BCS701', name: 'Internet of Things (IoT)', branch: 'CSE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS702', name: 'Parallel Computing', branch: 'CSE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS703', name: 'Cryptography & Network Security', branch: 'CSE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS714A', name: 'Deep Learning', branch: 'CSE', semester: 7, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCS786', name: 'Major Project Phase-II', branch: 'CSE', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BCS801', name: 'Technical Seminar', branch: 'CSE', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BCS802', name: 'Research / Industry Internship', branch: 'CSE', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // =====================================================================
  // ISE (INFORMATION SCIENCE & ENGINEERING) SEM 3 - 8 (VTU 2022 SCHEME)
  // =====================================================================
  { code: 'BCS301-IS', name: 'Mathematics for Computer Science', branch: 'ISE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS302-IS', name: 'Digital Design & Computer Organization', branch: 'ISE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS303-IS', name: 'Operating Systems', branch: 'ISE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS304-IS', name: 'Data Structures and Applications', branch: 'ISE', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCSL305-IS', name: 'Data Structures Laboratory', branch: 'ISE', semester: 3, credits: 1, scheme: 'VTU 2022' },
  { code: 'BIS306A', name: 'Object Oriented Programming with Java', branch: 'ISE', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCS401-IS', name: 'Analysis & Design of Algorithms', branch: 'ISE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCS402-IS', name: 'Microcontrollers', branch: 'ISE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCS403-IS', name: 'Database Management Systems', branch: 'ISE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCSL404-IS', name: 'Analysis & Design of Algorithms Lab', branch: 'ISE', semester: 4, credits: 1, scheme: 'VTU 2022' },
  { code: 'BIS405A', name: 'Discrete Mathematical Structures', branch: 'ISE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BUHK408-IS', name: 'Universal Human Values Course', branch: 'ISE', semester: 4, credits: 1, scheme: 'VTU 2022' },

  { code: 'BIS501', name: 'Software Engineering & Project Management', branch: 'ISE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS502', name: 'Computer Networks', branch: 'ISE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS503', name: 'Theory of Computation', branch: 'ISE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BISL504', name: 'Web Technology Lab', branch: 'ISE', semester: 5, credits: 1, scheme: 'VTU 2022' },
  { code: 'BIS515B', name: 'Data Mining & Warehousing', branch: 'ISE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BRMK557-IS', name: 'Research Methodology and IPR', branch: 'ISE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESK508-IS', name: 'Environmental Studies and E-Waste Management', branch: 'ISE', semester: 5, credits: 2, scheme: 'VTU 2022' },

  { code: 'BIS601', name: 'Full Stack Development', branch: 'ISE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS602', name: 'Machine Learning', branch: 'ISE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS613D', name: 'Cloud Computing & Security', branch: 'ISE', semester: 6, credits: 3, scheme: 'VTU 2022' },
  { code: 'BISL606', name: 'Machine Learning Lab', branch: 'ISE', semester: 6, credits: 1, scheme: 'VTU 2022' },
  { code: 'BIS685', name: 'Project Phase-I', branch: 'ISE', semester: 6, credits: 2, scheme: 'VTU 2022' },

  { code: 'BIS701', name: 'Big Data Analytics', branch: 'ISE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS702', name: 'Information & Network Security', branch: 'ISE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS703', name: 'Internet of Things (IoT)', branch: 'ISE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BIS786', name: 'Major Project Phase-II', branch: 'ISE', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BIS801', name: 'Technical Seminar', branch: 'ISE', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BIS802', name: 'Research / Industry Internship', branch: 'ISE', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // =====================================================================
  // DS (DATA SCIENCE — CSE DATA SCIENCE) SEM 3 - 8 (VTU 2022 SCHEME)
  // =====================================================================
  { code: 'BCD301', name: 'Mathematics for Computer Science & Data Science', branch: 'DS', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCD302', name: 'Digital Design & Computer Organization', branch: 'DS', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCD303', name: 'Operating Systems', branch: 'DS', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCD304', name: 'Data Structures and Applications', branch: 'DS', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCDL305', name: 'Data Structures Laboratory', branch: 'DS', semester: 3, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCD306B', name: 'Object Oriented Programming with Python', branch: 'DS', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCD401', name: 'Analysis & Design of Algorithms', branch: 'DS', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCD402', name: 'Artificial Intelligence & Data Science Foundations', branch: 'DS', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCD403', name: 'Database Management Systems', branch: 'DS', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCDL404', name: 'Analysis & Design of Algorithms Lab', branch: 'DS', semester: 4, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCD405A', name: 'Probability, Statistics & Linear Algebra for DS', branch: 'DS', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BUHK408-DS', name: 'Universal Human Values Course', branch: 'DS', semester: 4, credits: 1, scheme: 'VTU 2022' },

  { code: 'BCD501', name: 'Management, Entrepreneurship & Software Engineering', branch: 'DS', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BDS502', name: 'Computer Networks', branch: 'DS', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BDS503', name: 'Data Warehousing & Data Mining', branch: 'DS', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BDSL504', name: 'Data Visualization & Python Lab', branch: 'DS', semester: 5, credits: 1, scheme: 'VTU 2022' },
  { code: 'BDS515A', name: 'Natural Language Processing', branch: 'DS', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BRMK557-DS', name: 'Research Methodology and IPR', branch: 'DS', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESK508-DS', name: 'Environmental Studies and E-Waste Management', branch: 'DS', semester: 5, credits: 2, scheme: 'VTU 2022' },

  { code: 'BDS601', name: 'Big Data Analytics (Hadoop, Hive & Spark)', branch: 'DS', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BDS602', name: 'Machine Learning & Predictive Modeling', branch: 'DS', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BDS613C', name: 'Deep Learning & Generative AI', branch: 'DS', semester: 6, credits: 3, scheme: 'VTU 2022' },
  { code: 'BDSL606', name: 'Big Data & ML Laboratory', branch: 'DS', semester: 6, credits: 1, scheme: 'VTU 2022' },
  { code: 'BDS685', name: 'Project Phase-I', branch: 'DS', semester: 6, credits: 2, scheme: 'VTU 2022' },

  { code: 'BDS701', name: 'Time Series Analysis & MLOps', branch: 'DS', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BDS702', name: 'Cloud Data Engineering', branch: 'DS', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BDS703', name: 'Computer Vision & Image Analytics', branch: 'DS', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BDS786', name: 'Major Project Phase-II', branch: 'DS', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BDS801', name: 'Data Science Technical Seminar', branch: 'DS', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BDS802', name: 'Research / Industry Internship', branch: 'DS', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // =====================================================================
  // CYBER (CYBER SECURITY — CSE CYBER SECURITY) SEM 3 - 8 (VTU 2022 SCHEME)
  // =====================================================================
  { code: 'BCY301', name: 'Mathematics for Computer Science & Security', branch: 'CYBER', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY302', name: 'Digital Design & Computer Organization', branch: 'CYBER', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY303', name: 'Operating Systems & System Security', branch: 'CYBER', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY304', name: 'Data Structures and Applications', branch: 'CYBER', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCYL305', name: 'Data Structures Laboratory', branch: 'CYBER', semester: 3, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCY306A', name: 'Object Oriented Programming with Java', branch: 'CYBER', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCY401', name: 'Analysis & Design of Algorithms', branch: 'CYBER', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCY402', name: 'Microcontrollers & Hardware Security', branch: 'CYBER', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY403', name: 'Database Management Systems & DB Security', branch: 'CYBER', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCYL404', name: 'Analysis & Design of Algorithms Lab', branch: 'CYBER', semester: 4, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCY405A', name: 'Discrete Mathematical Structures & Number Theory', branch: 'CYBER', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BUHK408-CY', name: 'Universal Human Values Course', branch: 'CYBER', semester: 4, credits: 1, scheme: 'VTU 2022' },

  { code: 'BCY501', name: 'Software Engineering & Secure Coding', branch: 'CYBER', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY502', name: 'Computer Networks & Protocol Security', branch: 'CYBER', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY503', name: 'Cyber Laws, Forensics & Governance', branch: 'CYBER', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCYL504', name: 'Network Security & Linux Hardening Lab', branch: 'CYBER', semester: 5, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCY515A', name: 'Digital Forensics & Incident Response', branch: 'CYBER', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BRMK557-CY', name: 'Research Methodology and IPR', branch: 'CYBER', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESK508-CY', name: 'Environmental Studies and E-Waste Management', branch: 'CYBER', semester: 5, credits: 2, scheme: 'VTU 2022' },

  { code: 'BCY601', name: 'Cryptography & Network Security', branch: 'CYBER', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY602', name: 'Cloud Security & Zero Trust Architecture', branch: 'CYBER', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY613A', name: 'Blockchain & Smart Contract Security', branch: 'CYBER', semester: 6, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCYL606', name: 'Cryptography & Cyber Defense Lab', branch: 'CYBER', semester: 6, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCY685', name: 'Project Phase-I', branch: 'CYBER', semester: 6, credits: 2, scheme: 'VTU 2022' },

  { code: 'BCY701', name: 'Vulnerability Assessment and Penetration Testing (VAPT)', branch: 'CYBER', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY702', name: 'Ethical Hacking & Malware Analysis', branch: 'CYBER', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY703', name: 'Web Application Security & DevSecOps', branch: 'CYBER', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCY786', name: 'Major Project Phase-II', branch: 'CYBER', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BCY801', name: 'Cyber Security Technical Seminar', branch: 'CYBER', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BCY802', name: 'Research / Industry Internship', branch: 'CYBER', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // =====================================================================
  // ECE (ELECTRONICS & COMMUNICATION) SEM 3 - 8 (VTU 2022 SCHEME)
  // =====================================================================
  { code: 'BEC301', name: 'Mathematics-III for Electronics & Communication', branch: 'ECE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC302', name: 'Digital System Design using Verilog', branch: 'ECE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC303', name: 'Electronic Principles and Circuits', branch: 'ECE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC304', name: 'Network Analysis', branch: 'ECE', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BECL305', name: 'Analog & Digital Systems Lab', branch: 'ECE', semester: 3, credits: 1, scheme: 'VTU 2022' },
  { code: 'BEC306A', name: 'Electronic Instrumentation & Measurements', branch: 'ECE', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BEC401', name: 'Electromagnetics Theory', branch: 'ECE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEC402', name: 'Principles of Communication Systems', branch: 'ECE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC403', name: 'Control Systems', branch: 'ECE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BECL404', name: 'Communication Systems Lab', branch: 'ECE', semester: 4, credits: 1, scheme: 'VTU 2022' },
  { code: 'BEC405A', name: 'Microcontrollers & Embedded C', branch: 'ECE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BUHK408-EC', name: 'Universal Human Values Course', branch: 'ECE', semester: 4, credits: 1, scheme: 'VTU 2022' },

  { code: 'BEC501', name: 'Technological Innovation and Management Entrepreneurship', branch: 'ECE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEC502', name: 'Digital Signal Processing', branch: 'ECE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC503', name: 'Digital Communication', branch: 'ECE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BECL504', name: 'Digital Signal Processing Lab', branch: 'ECE', semester: 5, credits: 1, scheme: 'VTU 2022' },
  { code: 'BEC515B', name: 'VLSI Design & Testing', branch: 'ECE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BRMK557-EC', name: 'Research Methodology and IPR', branch: 'ECE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESK508-EC', name: 'Environmental Studies and E-Waste Management', branch: 'ECE', semester: 5, credits: 2, scheme: 'VTU 2022' },

  { code: 'BEC601', name: 'Embedded System Design (ARM Cortex & RTOS)', branch: 'ECE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC602', name: 'VLSI Design and ASIC Verification', branch: 'ECE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC613A', name: 'Optical & Satellite Communication', branch: 'ECE', semester: 6, credits: 3, scheme: 'VTU 2022' },
  { code: 'BECL606', name: 'Embedded Systems Lab', branch: 'ECE', semester: 6, credits: 1, scheme: 'VTU 2022' },
  { code: 'BEC685', name: 'Project Phase-I', branch: 'ECE', semester: 6, credits: 2, scheme: 'VTU 2022' },

  { code: 'BEC701', name: 'Microwave Engineering and Antenna Theory', branch: 'ECE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC702', name: 'Wireless & 5G Communication', branch: 'ECE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC703', name: 'IoT & Edge Hardware Systems', branch: 'ECE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEC786', name: 'Major Project Phase-II', branch: 'ECE', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BEC801', name: 'Technical Seminar', branch: 'ECE', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BEC802', name: 'Research / Industry Internship', branch: 'ECE', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // =====================================================================
  // EEE (ELECTRICAL & ELECTRONICS) SEM 3 - 8 (VTU 2022 SCHEME)
  // =====================================================================
  { code: 'BEE301', name: 'Engineering Mathematics-III for EEE', branch: 'EEE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE302', name: 'Electric Circuit Analysis', branch: 'EEE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE303', name: 'Analog Electronic Circuits', branch: 'EEE', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE304', name: 'Transformers & Generators', branch: 'EEE', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEEL305', name: 'Electrical Machines Lab-I', branch: 'EEE', semester: 3, credits: 1, scheme: 'VTU 2022' },
  { code: 'BEE306A', name: 'Digital Logic Circuits', branch: 'EEE', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BEE401', name: 'Electric Motors', branch: 'EEE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEE402', name: 'Transmission & Distribution', branch: 'EEE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE403', name: 'Microcontrollers', branch: 'EEE', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEEL404', name: 'Electrical Machines Lab-II', branch: 'EEE', semester: 4, credits: 1, scheme: 'VTU 2022' },
  { code: 'BEE405B', name: 'Power Electronics', branch: 'EEE', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BUHK408-EE', name: 'Universal Human Values Course', branch: 'EEE', semester: 4, credits: 1, scheme: 'VTU 2022' },

  { code: 'BEE501', name: 'Engineering Management and Entrepreneurship', branch: 'EEE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEE502', name: 'Signals & Systems', branch: 'EEE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE503', name: 'Control Systems', branch: 'EEE', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEEL504', name: 'Power Electronics & Control Lab', branch: 'EEE', semester: 5, credits: 1, scheme: 'VTU 2022' },
  { code: 'BEE515A', name: 'Renewable Energy Systems', branch: 'EEE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BRMK557-EE', name: 'Research Methodology and IPR', branch: 'EEE', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESK508-EE', name: 'Environmental Studies and E-Waste Management', branch: 'EEE', semester: 5, credits: 2, scheme: 'VTU 2022' },

  { code: 'BEE601', name: 'Power System Analysis', branch: 'EEE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE602', name: 'Switchgear & Protection', branch: 'EEE', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE613B', name: 'Electric Vehicle Technology', branch: 'EEE', semester: 6, credits: 3, scheme: 'VTU 2022' },
  { code: 'BEEL606', name: 'Power System Simulation Lab', branch: 'EEE', semester: 6, credits: 1, scheme: 'VTU 2022' },
  { code: 'BEE685', name: 'Project Phase-I', branch: 'EEE', semester: 6, credits: 2, scheme: 'VTU 2022' },

  { code: 'BEE701', name: 'High Voltage Engineering', branch: 'EEE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE702', name: 'Smart Grid & Microgrids', branch: 'EEE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE703', name: 'Power System Operation & Control', branch: 'EEE', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BEE786', name: 'Major Project Phase-II', branch: 'EEE', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BEE801', name: 'Technical Seminar', branch: 'EEE', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BEE802', name: 'Research / Industry Internship', branch: 'EEE', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // =====================================================================
  // MECH (MECHANICAL ENGINEERING) SEM 3 - 8 (VTU 2022 SCHEME)
  // =====================================================================
  { code: 'BME301', name: 'Mechanics of Materials', branch: 'MECH', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME302', name: 'Manufacturing Process', branch: 'MECH', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME303', name: 'Material Science & Engineering Metallurgy', branch: 'MECH', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME304', name: 'Basic Thermodynamics', branch: 'MECH', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BMEL305', name: 'Material Testing & Manufacturing Lab', branch: 'MECH', semester: 3, credits: 1, scheme: 'VTU 2022' },
  { code: 'BME306A', name: 'Computer Aided Machine Drawing', branch: 'MECH', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BME401', name: 'Applied Thermodynamics', branch: 'MECH', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BME402', name: 'Machining Science & Metrology', branch: 'MECH', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME403', name: 'Fluid Mechanics', branch: 'MECH', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BMEL404', name: 'Fluid Mechanics & Metrology Lab', branch: 'MECH', semester: 4, credits: 1, scheme: 'VTU 2022' },
  { code: 'BME405B', name: 'Kinematics of Machinery', branch: 'MECH', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BUHK408-ME', name: 'Universal Human Values Course', branch: 'MECH', semester: 4, credits: 1, scheme: 'VTU 2022' },

  { code: 'BME501', name: 'Industrial Management & Entrepreneurship', branch: 'MECH', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BME502', name: 'Design of Machine Elements', branch: 'MECH', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME503', name: 'Heat Transfer', branch: 'MECH', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BMEL504', name: 'Heat Transfer & Thermal Lab', branch: 'MECH', semester: 5, credits: 1, scheme: 'VTU 2022' },
  { code: 'BME515A', name: 'Finite Element Analysis', branch: 'MECH', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BRMK557-ME', name: 'Research Methodology and IPR', branch: 'MECH', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESK508-ME', name: 'Environmental Studies and E-Waste Management', branch: 'MECH', semester: 5, credits: 2, scheme: 'VTU 2022' },

  { code: 'BME601', name: 'Dynamics of Machinery', branch: 'MECH', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME602', name: 'Turbomachinery', branch: 'MECH', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME613A', name: 'Mechatronics & Robotics', branch: 'MECH', semester: 6, credits: 3, scheme: 'VTU 2022' },
  { code: 'BMEL606', name: 'CAD/CAM & Simulation Lab', branch: 'MECH', semester: 6, credits: 1, scheme: 'VTU 2022' },
  { code: 'BME685', name: 'Project Phase-I', branch: 'MECH', semester: 6, credits: 2, scheme: 'VTU 2022' },

  { code: 'BME701', name: 'Control Engineering', branch: 'MECH', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME702', name: 'Additive Manufacturing & Industry 4.0', branch: 'MECH', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME703', name: 'Operations Research & Total Quality Management', branch: 'MECH', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BME786', name: 'Major Project Phase-II', branch: 'MECH', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BME801', name: 'Technical Seminar', branch: 'MECH', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BME802', name: 'Research / Industry Internship', branch: 'MECH', semester: 8, credits: 10, scheme: 'VTU 2022' },

  // =====================================================================
  // CIVIL (CIVIL ENGINEERING) SEM 3 - 8 (VTU 2022 SCHEME)
  // =====================================================================
  { code: 'BCV301', name: 'Strength of Materials', branch: 'CIVIL', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV302', name: 'Engineering Surveying & Geomatics', branch: 'CIVIL', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV303', name: 'Engineering Geology', branch: 'CIVIL', semester: 3, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV304', name: 'Fluid Mechanics & Hydraulics', branch: 'CIVIL', semester: 3, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCVL305', name: 'Surveying & Material Testing Lab', branch: 'CIVIL', semester: 3, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCV306A', name: 'Building Materials & Construction', branch: 'CIVIL', semester: 3, credits: 3, scheme: 'VTU 2022' },

  { code: 'BCV401', name: 'Analysis of Structures', branch: 'CIVIL', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCV402', name: 'Water Supply & Treatment Engineering', branch: 'CIVIL', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV403', name: 'Concrete Technology', branch: 'CIVIL', semester: 4, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCVL404', name: 'Concrete & Highway Testing Lab', branch: 'CIVIL', semester: 4, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCV405A', name: 'Transportation Engineering', branch: 'CIVIL', semester: 4, credits: 3, scheme: 'VTU 2022' },
  { code: 'BUHK408-CV', name: 'Universal Human Values Course', branch: 'CIVIL', semester: 4, credits: 1, scheme: 'VTU 2022' },

  { code: 'BCV501', name: 'Construction Management and Entrepreneurship', branch: 'CIVIL', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCV502', name: 'Design of RC Structural Elements', branch: 'CIVIL', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV503', name: 'Geotechnical Engineering', branch: 'CIVIL', semester: 5, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCVL504', name: 'Geotechnical & Hydraulics Lab', branch: 'CIVIL', semester: 5, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCV515B', name: 'Hydrology & Irrigation Engineering', branch: 'CIVIL', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BRMK557-CV', name: 'Research Methodology and IPR', branch: 'CIVIL', semester: 5, credits: 3, scheme: 'VTU 2022' },
  { code: 'BESK508-CV', name: 'Environmental Studies and E-Waste Management', branch: 'CIVIL', semester: 5, credits: 2, scheme: 'VTU 2022' },

  { code: 'BCV601', name: 'Design of Steel Structural Elements', branch: 'CIVIL', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV602', name: 'Wastewater Engineering', branch: 'CIVIL', semester: 6, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV613A', name: 'Quantity Surveying & Estimation', branch: 'CIVIL', semester: 6, credits: 3, scheme: 'VTU 2022' },
  { code: 'BCVL606', name: 'Structural & Environmental Lab', branch: 'CIVIL', semester: 6, credits: 1, scheme: 'VTU 2022' },
  { code: 'BCV685', name: 'Project Phase-I', branch: 'CIVIL', semester: 6, credits: 2, scheme: 'VTU 2022' },

  { code: 'BCV701', name: 'Pre-stressed Concrete Structures', branch: 'CIVIL', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV702', name: 'Ground Improvement Techniques', branch: 'CIVIL', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV703', name: 'Design of Bridges & Earthquake Structures', branch: 'CIVIL', semester: 7, credits: 4, scheme: 'VTU 2022' },
  { code: 'BCV786', name: 'Major Project Phase-II', branch: 'CIVIL', semester: 7, credits: 6, scheme: 'VTU 2022' },

  { code: 'BCV801', name: 'Technical Seminar', branch: 'CIVIL', semester: 8, credits: 2, scheme: 'VTU 2022' },
  { code: 'BCV802', name: 'Research / Industry Internship', branch: 'CIVIL', semester: 8, credits: 10, scheme: 'VTU 2022' },
];
