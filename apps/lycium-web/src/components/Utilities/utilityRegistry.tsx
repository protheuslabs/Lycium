import type { ComponentType } from "react";
import { Activity, Atom, Calculator, Ruler, FlaskConical, Scale, Percent, Divide, Sigma, Superscript, SquareFunction, Triangle, Wind, TestTube2, Timer, LibraryBig, Zap, Cable, ArrowLeftRight, Gauge, Rotate3D, Binary, GraduationCap, AlignLeft, BookText, BookOpenText, BookCopy, Dices, TrendingUp, ChartNoAxesCombined, FileJson, Database, BadgeDollarSign, Headphones, AudioLines, ListTodo, CalendarClock, CalendarRange, Flame, Flag, CalendarRange as AcademicCalendar, Network, Regex, Cpu, FileCheck, CalendarPlus, Globe, Receipt, CreditCard, Palette, Crop, FileStack, QrCode, GitBranch, CalendarDays, Wallet, ShieldAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import ScientificCalculator from "./ScientificCalculator";
import UnitConverter from "./UnitConverter";
import ElementLookup from "./ElementLookup";
import type { UnitCategory } from "./utilityModel";
import { DilutionUtility, EquationBalancerUtility, MolarMassUtility, MolarityUtility, MoleMassUtility } from "./ChemistryUtilities";
import { FractionCalculatorUtility, PercentageCalculatorUtility, QuadraticSolverUtility, ScientificNotationUtility, SignificantFiguresUtility } from "./MathUtilities";
import { DescriptiveStatisticsUtility, MatrixCalculatorUtility, ProbabilityDistributionUtility, SimultaneousEquationUtility, VectorCalculatorUtility } from "./MathAnalysisUtilities";
import { EmpiricalFormulaUtility, HalfLifeUtility, IdealGasUtility, PHUtility, PhysicalConstantsUtility } from "./ChemistryReferenceUtilities";
import { ElectricalPowerUtility, OhmsLawUtility, ResistanceUtility, ResistorColorCodeUtility, VoltageDividerUtility } from "./EngineeringUtilities";
import { KinematicsUtility, NumberBaseUtility, ReynoldsNumberUtility, StressStrainUtility, TorqueUtility } from "./EngineeringMechanicsUtilities";
import { FinalExamGradeUtility, GpaUtility, ReadingTimeUtility, WeightedGradeUtility, WordCounterUtility } from "./AcademicUtilities";
import { CitationFormatterUtility, LatexEquationUtility, MathSymbolPickerUtility, RandomPickerUtility } from "./AcademicAdvancedUtilities";
import { AmbientSoundUtility, PomodoroTimerUtility, StudyRadioUtility } from "./FocusProductivityUtilities";
import { StudyTaskManagerUtility } from "./StudyTaskManager";
import { ExamCountdownUtility } from "./ExamCountdown";
import { TimeboxingPlannerUtility } from "./TimeboxingPlanner";
import { HabitTrackerUtility } from "./HabitTracker";
import { GoalTrackerUtility } from "./GoalTracker";
import { AcademicPlannerUtility } from "./AcademicPlanner";
import { NotebookUtility } from "./Notebook";
import { ReferenceManagerUtility } from "./ReferenceManager";
import { SpeechReaderUtility } from "./SpeechReader";
import { GradeTrackerUtility } from "./GradeTracker";
import { ConceptMapUtility } from "./ConceptMap";
import { BreakEvenUtility, CompoundInterestUtility, LoanCalculatorUtility, MarginMarkupUtility, NpvUtility } from "./FinanceUtilities";
import { CorrelationUtility, CsvJsonUtility, InflationUtility, RandomDatasetUtility, RoiUtility } from "./DataUtilities";
import { HypothesisTestingUtility } from "./HypothesisTestingUtility";
import { RegexTesterUtility } from "./RegexTesterUtility";
import { BooleanAlgebraUtility } from "./BooleanAlgebraUtility";
import { WritingClarityUtility } from "./WritingClarityUtility";
import { SyllabusExtractorUtility } from "./SyllabusExtractorUtility";
import { TimezoneOverlapUtility } from "./TimezoneOverlapUtility";
import { ExpenseSplitterUtility } from "./ExpenseSplitterUtility";
import { SubscriptionBudgetUtility } from "./SubscriptionBudgetUtility";
import { ColorContrastUtility } from "./ColorContrastUtility";
import { ImageRedactorUtility } from "./ImageRedactorUtility";
import { PdfOrganizerUtility } from "./PdfOrganizerUtility";
import { QrGeneratorUtility } from "./QrGeneratorUtility";
import { BookOpen, CheckSquare, Clock, Code2, FileSpreadsheet, FileText, KeyRound, PenTool, Sparkles, Type, Video } from "lucide-react";
import { SqlScratchpadUtility } from "./SqlScratchpadUtility";
import { PasswordGeneratorUtility } from "./PasswordGeneratorUtility";
import { DecisionMatrixUtility } from "./DecisionMatrixUtility";
import { PriorityMatrixUtility } from "./PriorityMatrixUtility";
import { TimeTrackerUtility } from "./TimeTrackerUtility";
import { ChecklistBuilderUtility } from "./ChecklistBuilderUtility";
import { TeleprompterUtility } from "./TeleprompterUtility";
import { JsonStudioUtility } from "./JsonStudioUtility";
import { BusinessModelCanvasUtility } from "./BusinessModelCanvasUtility";
import { ScreenRecorderUtility } from "./ScreenRecorderUtility";
import { MarkdownEditorUtility } from "./MarkdownEditorUtility";
import { SignatureMakerUtility } from "./SignatureMakerUtility";
import { JobTrackerUtility } from "./JobTrackerUtility";
import { ReadingTrackerUtility } from "./ReadingTrackerUtility";
import { TextExpanderUtility } from "./TextExpanderUtility";
import { DailyJournalUtility } from "./DailyJournalUtility";
import { DevEncodingUtility } from "./DevEncodingUtility";
import { RoutineBuilderUtility } from "./RoutineBuilderUtility";
import { MealPlannerUtility } from "./MealPlannerUtility";
import { InvoiceStudioUtility } from "./InvoiceStudioUtility";
import { TextDiffUtility } from "./TextDiffUtility";
import { DesignHelpersUtility } from "./DesignHelpersUtility";
import { FileChecksumUtility } from "./FileChecksumUtility";
import { ImageConverterUtility } from "./ImageConverterUtility";
import { CronBuilderUtility } from "./CronBuilderUtility";
import { TextToolsUtility } from "./TextToolsUtility";
import { DiceSimulatorUtility } from "./DiceSimulatorUtility";
import { ScreenshotStudioUtility } from "./ScreenshotStudioUtility";
import { PdfImageConverterUtility } from "./PdfImageConverterUtility";
import { ChartBuilderUtility } from "./ChartBuilderUtility";
import { ArgumentMapperUtility } from "./ArgumentMapperUtility";
import { MeetingPlannerUtility } from "./MeetingPlannerUtility";
import { WeeklyBudgetUtility } from "./WeeklyBudgetUtility";
import { MarkdownTableUtility } from "./MarkdownTableUtility";
import { SvgOptimizerUtility } from "./SvgOptimizerUtility";
import { JsonSchemaUtility } from "./JsonSchemaUtility";
import { PdfPageExtractorUtility } from "./PdfPageExtractorUtility";
import { SleepPlannerUtility } from "./SleepPlannerUtility";
import { PackingListUtility } from "./PackingListUtility";
import { ChorePlannerUtility } from "./ChorePlannerUtility";
import { DistractionLogUtility } from "./DistractionLogUtility";
import { GiftPlannerUtility } from "./GiftPlannerUtility";
import { PersonalInventoryUtility } from "./PersonalInventoryUtility";
import { BarcodeGeneratorUtility } from "./BarcodeGeneratorUtility";
import { ImageMetadataUtility } from "./ImageMetadataUtility";
import { BatchRenamerUtility } from "./BatchRenamerUtility";
import { ResponsivePreviewUtility } from "./ResponsivePreviewUtility";
import { WorkloadPlannerUtility } from "./WorkloadPlannerUtility";
import { TravelPlannerUtility } from "./TravelPlannerUtility";
import { HomeMaintenanceUtility } from "./HomeMaintenanceUtility";
import { EventPlannerUtility } from "./EventPlannerUtility";
import { ScreenTimeJournalUtility } from "./ScreenTimeJournalUtility";
import { RecipeStudioUtility } from "./RecipeStudioUtility";
import { WardrobePlannerUtility } from "./WardrobePlannerUtility";
import { FamilyOrganizerUtility } from "./FamilyOrganizerUtility";
import { RelationshipManagerUtility } from "./RelationshipManagerUtility";
import { DigitalDeclutterUtility } from "./DigitalDeclutterUtility";
import { LifeDashboardUtility } from "./LifeDashboardUtility";
import { SchedulePollUtility } from "./SchedulePollUtility";
import { PdfCompressorUtility } from "./PdfCompressorUtility";
import { ImageToPdfUtility } from "./ImageToPdfUtility";
import { FileConverterUtility, HeicToJpgUtility } from "./FileConverterUtility";
import { FaviconGeneratorUtility } from "./FaviconGeneratorUtility";
import { DuplicateFileFinderUtility } from "./DuplicateFileFinderUtility";
import { QrScannerUtility } from "./QrScannerUtility";
import { PdfToImageUtility } from "./PdfToImageUtility";
import { OcrScannerUtility } from "./OcrScannerUtility";
import { PersonalWikiUtility } from "./PersonalWikiUtility";
import { ApiStudioUtility } from "./ApiStudioUtility";
import { AlgorithmVisualizerUtility } from "./AlgorithmVisualizerUtility";
import { IdeaIncubatorUtility } from "./IdeaIncubatorUtility";
import { PricingSimulatorUtility } from "./PricingSimulatorUtility";
import { KpiDashboardUtility } from "./KpiDashboardUtility";
import { ScenarioPlannerUtility } from "./ScenarioPlannerUtility";
import { SopBuilderUtility } from "./SopBuilderUtility";
import { DatabaseDesignerUtility } from "./DatabaseDesignerUtility";
import { ProposalBuilderUtility } from "./ProposalBuilderUtility";
import { MemoryPalaceUtility } from "./MemoryPalaceUtility";
import { CodeStudioWorkspace } from "./CodeStudioWorkspace";
import { FormBuilderUtility } from "./FormBuilderUtility";
import { SubtitleEditorUtility } from "./SubtitleEditorUtility";
import { TerminalTrainerUtility } from "./TerminalTrainerUtility";
import { DiagramStudioUtility } from "./DiagramStudioUtility";
import AudioStudioWorkspace from "./AudioStudioEntry";
import { FinancialModelingUtility } from "./FinancialModelingUtility";
import { SpreadsheetStudioUtility } from "./SpreadsheetStudioUtility";
import { VectorStudioUtility } from "./VectorStudioUtility";
import { DatabaseStudioUtility } from "./DatabaseStudioUtility";
import { NotebookStudioUtility } from "./NotebookStudioUtility";
import { UiDesignerUtility } from "./UiDesignerUtility";
import { ThreeDStudioUtility } from "./ThreeDStudioUtility";
import { WebsiteBuilderUtility } from "./WebsiteBuilderUtility";
import { FloorPlanUtility } from "./FloorPlanUtility";
import { ArchitectureDesignerUtility } from "./ArchitectureDesignerUtility";

export type UtilityComponentProps = {
  initialInput?: string;
  initialCategory?: UnitCategory;
  onResult?: (value: string) => void;
};

export type ToolTileSize = "compact" | "standard" | "expanded";

export type UtilityEntry = {
  id: string;
  name: string;
  description: string;
  subject: string;
  route: string;
  tileSize?: ToolTileSize;
  icon: LucideIcon;
  component: ComponentType<UtilityComponentProps>;
  recommendations: string[];
};

export const UTILITY_REGISTRY: UtilityEntry[] = [
  { id: "scientific-calculator", name: "Scientific Calculator", description: "Evaluate expressions, powers, roots, and trigonometric functions.", subject: "Mathematics", route: "/utilities/scientific-calculator", icon: Calculator, component: ScientificCalculator, recommendations: ["orvane", "reaction", "molecule", "atom", "practice"] },
  { id: "unit-converter", name: "Unit Converter", description: "Convert common scientific and everyday measurements.", subject: "Science", route: "/utilities/unit-converter", icon: Ruler, component: UnitConverter, recommendations: ["orvane", "reaction", "molecule"] },
  { id: "element-lookup", name: "Element Lookup", description: "Look up atomic numbers, weights, groups, and periods.", subject: "Chemistry", route: "/utilities/element-lookup", icon: Atom, component: ElementLookup, recommendations: ["reaction", "molecule", "atom", "periodic-table"] },
  { id: "molar-mass", name: "Molar Mass", description: "Calculate a compound’s molar mass from its chemical formula.", subject: "Chemistry", route: "/utilities/molar-mass", icon: Scale, component: MolarMassUtility, recommendations: ["reaction", "molecule"] },
  { id: "mole-mass", name: "Mole and Mass Converter", description: "Convert between compound mass, amount, and particle count.", subject: "Chemistry", route: "/utilities/mole-mass", icon: FlaskConical, component: MoleMassUtility, recommendations: ["reaction", "molecule"] },
  { id: "molarity", name: "Molarity Calculator", description: "Calculate solution concentration from solute amount and volume.", subject: "Chemistry", route: "/utilities/molarity", icon: FlaskConical, component: MolarityUtility, recommendations: ["reaction"] },
  { id: "dilution", name: "Dilution Calculator", description: "Solve concentration and volume relationships with C₁V₁ = C₂V₂.", subject: "Chemistry", route: "/utilities/dilution", icon: Percent, component: DilutionUtility, recommendations: ["reaction"] },
  { id: "equation-balancer", name: "Equation Balancer", description: "Balance chemical equations while conserving atoms and charge.", subject: "Chemistry", route: "/utilities/equation-balancer", icon: FlaskConical, component: EquationBalancerUtility, recommendations: ["reaction"] },
  { id: "fraction-calculator", name: "Fraction Calculator", description: "Add, subtract, multiply, and divide simplified fractions and mixed numbers.", subject: "Mathematics", route: "/utilities/fraction-calculator", icon: Divide, component: FractionCalculatorUtility, recommendations: ["orvane", "practice"] },
  { id: "percentage-calculator", name: "Percentage Calculator", description: "Calculate a percentage of a value, percentage change, or the original value.", subject: "Mathematics", route: "/utilities/percentage-calculator", icon: Percent, component: PercentageCalculatorUtility, recommendations: ["orvane", "practice"] },
  { id: "scientific-notation", name: "Scientific Notation Converter", description: "Convert values to standard, scientific, and engineering notation.", subject: "Mathematics", route: "/utilities/scientific-notation", icon: Superscript, component: ScientificNotationUtility, recommendations: ["orvane", "reaction"] },
  { id: "significant-figures", name: "Significant Figures Calculator", description: "Count, round, and calculate with significant-figure precision rules.", subject: "Mathematics", route: "/utilities/significant-figures", icon: Sigma, component: SignificantFiguresUtility, recommendations: ["orvane", "reaction"] },
  { id: "quadratic-solver", name: "Quadratic Equation Solver", description: "Solve quadratic equations with real or complex roots.", subject: "Mathematics", route: "/utilities/quadratic-solver", icon: SquareFunction, component: QuadraticSolverUtility, recommendations: ["orvane", "practice"] },
  { id: "simultaneous-equations", name: "Simultaneous Equation Solver", description: "Solve small systems of linear equations and identify dependent or inconsistent systems.", subject: "Mathematics", route: "/utilities/simultaneous-equations", icon: Calculator, component: SimultaneousEquationUtility, recommendations: ["orvane", "practice"] },
  { id: "matrix-calculator", name: "Matrix Calculator", description: "Add, multiply, transpose, and find determinants or inverses of small matrices.", subject: "Mathematics", route: "/utilities/matrix-calculator", icon: Sigma, component: MatrixCalculatorUtility, recommendations: ["orvane"] },
  { id: "vector-calculator", name: "Vector Calculator", description: "Calculate vector magnitude, normalization, products, and angles in 3D.", subject: "Mathematics", route: "/utilities/vector-calculator", icon: Triangle, component: VectorCalculatorUtility, recommendations: ["orvane", "reaction"] },
  { id: "descriptive-statistics", name: "Descriptive Statistics Calculator", description: "Summarize numerical data with center, spread, modes, and quartiles.", subject: "Mathematics", route: "/utilities/descriptive-statistics", icon: Sigma, component: DescriptiveStatisticsUtility, recommendations: ["orvane", "practice"] },
  { id: "probability-distributions", name: "Probability Distribution Calculator", description: "Explore common discrete and continuous probability distributions.", subject: "Mathematics", route: "/utilities/probability-distributions", icon: Activity, component: ProbabilityDistributionUtility, recommendations: ["orvane", "practice"] },
  { id: "empirical-formula", name: "Empirical Formula Calculator", description: "Determine a simplest whole-number formula from elemental composition.", subject: "Chemistry", route: "/utilities/empirical-formula", icon: FlaskConical, component: EmpiricalFormulaUtility, recommendations: ["reaction", "practice"] },
  { id: "ideal-gas-law", name: "Ideal Gas Law Calculator", description: "Solve pressure, volume, amount, or absolute temperature using PV = nRT.", subject: "Chemistry", route: "/utilities/ideal-gas-law", icon: Wind, component: IdealGasUtility, recommendations: ["reaction", "practice"] },
  { id: "ph-calculator", name: "pH Calculator", description: "Relate pH, pOH, and hydrogen or hydroxide ion concentrations.", subject: "Chemistry", route: "/utilities/ph-calculator", icon: TestTube2, component: PHUtility, recommendations: ["reaction", "practice"] },
  { id: "half-life-calculator", name: "Half-life Calculator", description: "Calculate exponential decay from initial quantity, time, and half-life.", subject: "Chemistry", route: "/utilities/half-life-calculator", icon: Timer, component: HalfLifeUtility, recommendations: ["atom", "practice"] },
  { id: "physical-constants", name: "Physical Constants Reference", description: "Search SI defining constants and selected conventional values.", subject: "Science", route: "/utilities/physical-constants", icon: LibraryBig, component: PhysicalConstantsUtility, recommendations: ["orvane", "reaction", "practice"] },
  { id: "ohms-law", name: "Ohm’s Law Calculator", description: "Solve voltage, current, or resistance using V = IR.", subject: "Engineering", route: "/utilities/ohms-law", icon: Zap, component: OhmsLawUtility, recommendations: ["orvane", "practice"] },
  { id: "resistor-color-code", name: "Resistor Color Code Decoder", description: "Decode four-, five-, and six-band resistor values and tolerances.", subject: "Engineering", route: "/utilities/resistor-color-code", icon: Cable, component: ResistorColorCodeUtility, recommendations: ["practice"] },
  { id: "resistance-calculator", name: "Series and Parallel Resistance Calculator", description: "Calculate equivalent resistance for series or parallel networks.", subject: "Engineering", route: "/utilities/resistance-calculator", icon: ArrowLeftRight, component: ResistanceUtility, recommendations: ["practice"] },
  { id: "voltage-divider", name: "Voltage Divider Calculator", description: "Calculate an ideal unloaded divider’s input, output, or resistor values.", subject: "Engineering", route: "/utilities/voltage-divider", icon: Activity, component: VoltageDividerUtility, recommendations: ["practice"] },
  { id: "electrical-power", name: "Electrical Power Calculator", description: "Solve power, voltage, current, or resistance from consistent circuit values.", subject: "Engineering", route: "/utilities/electrical-power", icon: Zap, component: ElectricalPowerUtility, recommendations: ["practice"] },
  { id: "kinematics-calculator", name: "Kinematics Calculator", description: "Solve constant-acceleration velocity and displacement equations.", subject: "Engineering", route: "/utilities/kinematics-calculator", icon: Activity, component: KinematicsUtility, recommendations: ["practice", "orvane"] },
  { id: "torque-calculator", name: "Torque Calculator", description: "Calculate torque from force, lever arm, and their included angle.", subject: "Engineering", route: "/utilities/torque-calculator", icon: Rotate3D, component: TorqueUtility, recommendations: ["practice"] },
  { id: "stress-strain-calculator", name: "Stress and Strain Calculator", description: "Calculate engineering stress, strain, and Young’s modulus from specimen measurements.", subject: "Engineering", route: "/utilities/stress-strain-calculator", icon: Gauge, component: StressStrainUtility, recommendations: ["practice"] },
  { id: "reynolds-number", name: "Reynolds Number Calculator", description: "Estimate internal pipe flow Reynolds number and regime from fluid properties.", subject: "Engineering", route: "/utilities/reynolds-number", icon: Wind, component: ReynoldsNumberUtility, recommendations: ["practice"] },
  { id: "number-base-converter", name: "Number Base Converter", description: "Convert exact whole numbers between binary, octal, decimal, and hexadecimal.", subject: "Mathematics", route: "/utilities/number-base-converter", icon: Binary, component: NumberBaseUtility, recommendations: ["orvane", "practice"] },
  { id: "gpa-calculator", name: "GPA Calculator", description: "Calculate credit-weighted GPA using a selectable common grading scale.", subject: "Study & Teaching", route: "/utilities/gpa-calculator", icon: GraduationCap, component: GpaUtility, recommendations: ["practice"] },
  { id: "weighted-grade-calculator", name: "Weighted Grade Calculator", description: "Calculate a course grade from category scores and weights totaling 100%.", subject: "Study & Teaching", route: "/utilities/weighted-grade-calculator", icon: Percent, component: WeightedGradeUtility, recommendations: ["practice"] },
  { id: "final-exam-grade-calculator", name: "Final Exam Grade Calculator", description: "Estimate the final exam score needed to reach a target course grade.", subject: "Study & Teaching", route: "/utilities/final-exam-grade-calculator", icon: Sigma, component: FinalExamGradeUtility, recommendations: ["practice"] },
  { id: "word-counter", name: "Word and Character Counter", description: "Count words, characters, sentences, and paragraphs in text.", subject: "Study & Teaching", route: "/utilities/word-counter", icon: AlignLeft, component: WordCounterUtility, recommendations: ["practice"] },
  { id: "reading-time-estimator", name: "Reading and Speaking Time Estimator", description: "Estimate reading and narration time at configurable word-per-minute rates.", subject: "Study & Teaching", route: "/utilities/reading-time-estimator", icon: Timer, component: ReadingTimeUtility, recommendations: ["practice"] },
  { id: "citation-formatter", name: "Citation Formatter", description: "Format a basic APA, MLA, or Chicago reference from supplied metadata.", subject: "Study & Teaching", route: "/utilities/citation-formatter", icon: BookText, component: CitationFormatterUtility, recommendations: ["practice"] },
  { id: "latex-equation-editor", name: "LaTeX Equation Editor", description: "Compose a mathematical expression with MathLive and copy its LaTeX source.", subject: "Mathematics", route: "/utilities/latex-equation-editor", icon: SquareFunction, component: LatexEquationUtility, recommendations: ["orvane", "practice"] },
  { id: "math-symbol-picker", name: "Mathematical Symbol Picker", description: "Search Greek, mathematical, chemistry, and physics symbols to copy.", subject: "Mathematics", route: "/utilities/math-symbol-picker", icon: Sigma, component: MathSymbolPickerUtility, recommendations: ["orvane", "practice"] },
  { id: "pomodoro-timer", name: "Pomodoro Timer", description: "Run configurable focus and break intervals for study sessions.", subject: "Study & Teaching", route: "/utilities/pomodoro-timer", tileSize: "standard", icon: Timer, component: PomodoroTimerUtility, recommendations: ["practice"] },
  { id: "study-radio", name: "Study Radio", description: "Listen to continuous lo-fi radio while you study.", subject: "Study & Teaching", route: "/utilities/study-radio", tileSize: "standard", icon: Headphones, component: StudyRadioUtility, recommendations: ["practice"] },
  { id: "ambient-sound-mixer", name: "Ambient Sound Mixer", description: "Mix generated ambience and noise textures for focus.", subject: "Study & Teaching", route: "/utilities/ambient-sound-mixer", tileSize: "standard", icon: AudioLines, component: AmbientSoundUtility, recommendations: ["practice"] },
  { id: "task-manager", name: "Task Manager", description: "Organize study tasks with lists, checklists, priorities, due dates, an Eisenhower matrix, and a Kanban board.", subject: "Study & Teaching", route: "/utilities/task-manager", tileSize: "standard", icon: ListTodo, component: StudyTaskManagerUtility, recommendations: ["practice"] },
  { id: "exam-countdown", name: "Exam Countdown", description: "Track time remaining until upcoming exams and important study dates.", subject: "Study & Teaching", route: "/utilities/exam-countdown", tileSize: "standard", icon: CalendarClock, component: ExamCountdownUtility, recommendations: ["practice"] },
  { id: "timeboxing-planner", name: "Timeboxing Planner", description: "Plan a focused daily schedule with saved, non-overlapping time blocks.", subject: "Study & Teaching", route: "/utilities/timeboxing-planner", tileSize: "standard", icon: CalendarRange, component: TimeboxingPlannerUtility, recommendations: ["practice"] },
  { id: "habit-tracker", name: "Habit Tracker", description: "Build daily study routines with check-ins, weekly history, and streaks.", subject: "Study & Teaching", route: "/utilities/habit-tracker", tileSize: "standard", icon: Flame, component: HabitTrackerUtility, recommendations: ["practice"] },
  { id: "goal-tracker", name: "Goal Tracker", description: "Track measurable study and personal goals with progress and target dates.", subject: "Study & Teaching", route: "/utilities/goal-tracker", tileSize: "standard", icon: Flag, component: GoalTrackerUtility, recommendations: ["practice"] },
  { id: "academic-planner", name: "Academic Planner", description: "Plan a semester calendar for classes, assignment deadlines, and study sessions.", subject: "Study & Teaching", route: "/utilities/academic-planner", tileSize: "standard", icon: AcademicCalendar, component: AcademicPlannerUtility, recommendations: ["practice"] },
  { id: "notebook", name: "Notebook", description: "Write lesson-linked and personal study notes with Cornell, outline, active recall, Feynman, or Markdown formats.", subject: "Study & Teaching", route: "/utilities/notebook", tileSize: "standard", icon: BookOpenText, component: NotebookUtility, recommendations: ["practice"] },
  { id: "reference-manager", name: "Reference Manager", description: "Save and search sources, keep reading notes, and reuse Lycium's citation formatter.", subject: "Study & Teaching", route: "/utilities/reference-manager", tileSize: "standard", icon: BookCopy, component: ReferenceManagerUtility, recommendations: ["practice"] },
  { id: "speech-reader", name: "Speech Reader", description: "Quickly turn a short passage into private, on-device neural speech.", subject: "Study & Teaching", route: "/utilities/speech-reader", tileSize: "standard", icon: AudioLines, component: SpeechReaderUtility, recommendations: ["practice"] },
  { id: "grade-tracker", name: "Grade Tracker", description: "Track course grades and credits and calculate a semester GPA.", subject: "Study & Teaching", route: "/utilities/grade-tracker", tileSize: "standard", icon: GraduationCap, component: GradeTrackerUtility, recommendations: ["practice"] },
  { id: "mind-concept-map", name: "Mind Map and Concept Map", description: "Organize study ideas in mind maps or explain them with labeled concept relationships.", subject: "Study & Teaching", route: "/utilities/mind-concept-map", tileSize: "standard", icon: Network, component: ConceptMapUtility, recommendations: ["practice"] },
  { id: "random-picker", name: "Random Picker", description: "Select one random entry from a supplied list of names, questions, or choices.", subject: "Study & Teaching", route: "/utilities/random-picker", icon: Dices, component: RandomPickerUtility, recommendations: ["practice"] },
  { id: "compound-interest", name: "Compound Interest Calculator", description: "Project a balance with regular end-of-period contributions and compound interest.", subject: "Business & Finance", route: "/utilities/compound-interest", icon: Percent, component: CompoundInterestUtility, recommendations: ["practice"] },
  { id: "loan-calculator", name: "Loan Calculator", description: "Estimate fixed-rate monthly payments, total interest, and amortization.", subject: "Business & Finance", route: "/utilities/loan-calculator", icon: Scale, component: LoanCalculatorUtility, recommendations: ["practice"] },
  { id: "break-even-calculator", name: "Break-even Calculator", description: "Calculate the sales volume needed to cover fixed and per-unit costs.", subject: "Business & Finance", route: "/utilities/break-even-calculator", icon: Activity, component: BreakEvenUtility, recommendations: ["practice"] },
  { id: "profit-margin-calculator", name: "Profit Margin and Markup Calculator", description: "Calculate profit, margin, and markup from revenue and cost.", subject: "Business & Finance", route: "/utilities/profit-margin-calculator", icon: Percent, component: MarginMarkupUtility, recommendations: ["practice"] },
  { id: "net-present-value", name: "Net Present Value Calculator", description: "Discount an ordered series of cash flows to calculate NPV.", subject: "Business & Finance", route: "/utilities/net-present-value", icon: TrendingUp, component: NpvUtility, recommendations: ["practice"] },
  { id: "roi-calculator", name: "Return on Investment Calculator", description: "Calculate simple investment gain and return as a percentage of initial cost.", subject: "Business & Finance", route: "/utilities/roi-calculator", icon: BadgeDollarSign, component: RoiUtility, recommendations: ["practice"] },
  { id: "inflation-calculator", name: "Inflation Calculator", description: "Estimate the future cost of an amount using an inflation rate you provide.", subject: "Business & Finance", route: "/utilities/inflation-calculator", icon: TrendingUp, component: InflationUtility, recommendations: ["practice"] },
  { id: "csv-json-converter", name: "CSV and JSON Converter", description: "Convert ordinary tabular data between quoted CSV and JSON arrays of objects.", subject: "Data & Analysis", route: "/utilities/csv-json-converter", icon: FileJson, component: CsvJsonUtility, recommendations: ["practice"] },
  { id: "random-dataset-generator", name: "Random Dataset Generator", description: "Generate reproducible uniform, normal, or integer x,y sample data.", subject: "Data & Analysis", route: "/utilities/random-dataset-generator", icon: Database, component: RandomDatasetUtility, recommendations: ["orvane"] },
  { id: "correlation-regression", name: "Correlation and Regression Calculator", description: "Calculate Pearson correlation and a simple least-squares linear fit.", subject: "Data & Analysis", route: "/utilities/correlation-regression", icon: ChartNoAxesCombined, component: CorrelationUtility, recommendations: ["orvane"] },
  { id: "hypothesis-testing", name: "Hypothesis Testing Calculator", description: "Run t-tests, z-tests, proportion tests, and chi-square goodness-of-fit with shaded p-value regions and confidence intervals.", subject: "Mathematics", route: "/utilities/hypothesis-testing", tileSize: "standard", icon: Activity, component: HypothesisTestingUtility, recommendations: ["orvane", "practice"] },
  { id: "regex-tester", name: "Regex Tester and Explainer", description: "Test regular expressions with live highlights, capture groups, and plain-English token explanations.", subject: "Study & Teaching", route: "/utilities/regex-tester", tileSize: "standard", icon: Regex, component: RegexTesterUtility, recommendations: ["practice"] },
  { id: "boolean-algebra", name: "Boolean Algebra Playground", description: "Evaluate boolean formulas into interactive truth tables, canonical forms, and Quine-McCluskey minimized SOP expressions.", subject: "Mathematics", route: "/utilities/boolean-algebra", tileSize: "standard", icon: Cpu, component: BooleanAlgebraUtility, recommendations: ["orvane", "practice"] },
  { id: "writing-clarity", name: "Writing Clarity Check", description: "Check readability, passive voice, hedge phrases, repeated words, and sentence pacing locally.", subject: "Study & Teaching", route: "/utilities/writing-clarity", icon: FileCheck, component: WritingClarityUtility, recommendations: ["practice"] },
  { id: "syllabus-extractor", name: "Syllabus Schedule Extractor", description: "Extract dated exams and assignments with grade weights from pasted syllabus text and export .ics or local plans.", subject: "Study & Teaching", route: "/utilities/syllabus-extractor", tileSize: "standard", icon: CalendarPlus, component: SyllabusExtractorUtility, recommendations: ["practice"] },
  { id: "timezone-overlap", name: "Timezone Overlap Finder", description: "Compare member timezones and awake windows to find mutual meeting slots cleanly.", subject: "Study & Teaching", route: "/utilities/timezone-overlap", icon: Globe, component: TimezoneOverlapUtility, recommendations: ["practice"] },
  { id: "expense-splitter", name: "Group Expense Splitter", description: "Split shared bills with optional tax and tip and compute minimum transfers to settle up.", subject: "Business & Finance", route: "/utilities/expense-splitter", tileSize: "standard", icon: Receipt, component: ExpenseSplitterUtility, recommendations: ["practice"] },
  { id: "subscription-budget", name: "Subscription and Work-Hours Audit", description: "Audit recurring subscriptions, 5-year opportunity cost, and true cost in hours worked.", subject: "Business & Finance", route: "/utilities/subscription-budget", tileSize: "standard", icon: CreditCard, component: SubscriptionBudgetUtility, recommendations: ["practice"] },
  { id: "color-contrast-studio", name: "Color Palette and Contrast Studio", description: "Test WCAG 2.1 AA/AAA color contrast ratios and generate harmonious palettes with CSS variables.", subject: "Study & Teaching", route: "/utilities/color-contrast-studio", icon: Palette, component: ColorContrastUtility, recommendations: ["slideshow", "blackboard"] },
  { id: "image-redactor", name: "Image Crop and Redactor", description: "Redact sensitive regions by blackout or mosaic pixelation, crop to presets, and export metadata-free images.", subject: "Study & Teaching", route: "/utilities/image-redactor", tileSize: "standard", icon: Crop, component: ImageRedactorUtility, recommendations: ["slideshow", "blackboard"] },
  { id: "pdf-organizer", name: "PDF Merger and Splitter", description: "Merge, reorder, rotate, and split PDF pages locally into derivative files without uploading coursework.", subject: "Study & Teaching", route: "/utilities/pdf-organizer", tileSize: "standard", icon: FileStack, component: PdfOrganizerUtility, recommendations: ["slideshow", "practice"] },
  { id: "qr-generator", name: "QR Code and Card Generator", description: "Generate offline SVG and PNG QR codes for URLs, Wi-Fi cards, and emails with live scan-contrast checks.", subject: "Study & Teaching", route: "/utilities/qr-generator", icon: QrCode, component: QrGeneratorUtility, recommendations: ["slideshow"] },
  { id: "sql-scratchpad", name: "SQL on CSV and JSON Scratchpad", description: "Run browser-local SQL queries over CSV, JSON, and Parquet datasets using lazy-loaded DuckDB-WASM.", subject: "Data & Analysis", route: "/utilities/sql-scratchpad", tileSize: "standard", icon: Database, component: SqlScratchpadUtility, recommendations: ["orvane"] },
  { id: "password-generator", name: "Password Generator", description: "Generate cryptographically secure passwords, passphrases, and PINs locally with Web Crypto.", subject: "General", route: "/utilities/password-generator", icon: KeyRound, component: PasswordGeneratorUtility, recommendations: ["qr-generator"] },
  { id: "decision-matrix", name: "Decision Matrix", description: "Compare options against weighted criteria with automatic scoring and ranking.", subject: "Study & Teaching", route: "/utilities/decision-matrix", tileSize: "standard", icon: Scale, component: DecisionMatrixUtility, recommendations: ["priority-matrix"] },
  { id: "priority-matrix", name: "Priority Matrix", description: "Organize tasks into an interactive Eisenhower matrix (Do, Schedule, Delegate, Eliminate).", subject: "Study & Teaching", route: "/utilities/priority-matrix", tileSize: "standard", icon: CheckSquare, component: PriorityMatrixUtility, recommendations: ["decision-matrix", "planner"] },
  { id: "time-tracker", name: "Time Tracker", description: "Track time by activity and project with a live stopwatch and local session log.", subject: "Study & Teaching", route: "/utilities/time-tracker", icon: Timer, component: TimeTrackerUtility, recommendations: ["pomodoro"] },
  { id: "checklist-builder", name: "Checklist Builder", description: "Create reusable checklists with templates for exam prep, essays, and travel.", subject: "Study & Teaching", route: "/utilities/checklist-builder", icon: CheckSquare, component: ChecklistBuilderUtility, recommendations: ["priority-matrix"] },
  { id: "teleprompter", name: "Teleprompter", description: "Scroll presentation scripts smoothly with adjustable speed, text size, mirror mode, and fullscreen.", subject: "Study & Teaching", route: "/utilities/teleprompter", icon: FileText, component: TeleprompterUtility, recommendations: ["slideshow", "screen-recorder"] },
  { id: "json-studio", name: "JSON Studio", description: "Format, minify, validate, and export JSON documents locally in your browser.", subject: "General", route: "/utilities/json-studio", icon: Code2, component: JsonStudioUtility, recommendations: ["regex-tester", "sql-scratchpad"] },
  { id: "business-model-canvas", name: "Business Model Canvas", description: "Map out the 9 building blocks of a business model locally and export as Markdown.", subject: "Business & Finance", route: "/utilities/business-model-canvas", tileSize: "standard", icon: FileSpreadsheet, component: BusinessModelCanvasUtility, recommendations: ["decision-matrix"] },
  { id: "screen-recorder", name: "Screen Recorder", description: "Record your screen, window, or browser tab with optional microphone audio locally as WebM.", subject: "Study & Teaching", route: "/utilities/screen-recorder", tileSize: "standard", icon: Video, component: ScreenRecorderUtility, recommendations: ["teleprompter"] },
  { id: "markdown-editor", name: "Markdown Editor", description: "Write and preview Markdown notes side-by-side with word counts and .md export.", subject: "Study & Teaching", route: "/utilities/markdown-editor", icon: FileText, component: MarkdownEditorUtility, recommendations: ["writing-clarity"] },
  { id: "signature-maker", name: "Signature Maker", description: "Draw a clean digital signature in your browser and export as a transparent PNG.", subject: "General", route: "/utilities/signature-maker", icon: PenTool, component: SignatureMakerUtility, recommendations: ["pdf-organizer"] },
  { id: "job-tracker", name: "Job Search CRM", description: "Manage job pipelines, companies, contacts, follow-ups, documents, and search analytics locally.", subject: "Business & Finance", route: "/utilities/job-tracker", tileSize: "expanded", icon: FileSpreadsheet, component: JobTrackerUtility, recommendations: ["checklist-builder"] },
  { id: "reading-tracker", name: "Reading Tracker", description: "Track books, pages read, and completion percentages locally.", subject: "Study & Teaching", route: "/utilities/reading-tracker", icon: BookOpen, component: ReadingTrackerUtility, recommendations: ["library"] },
  { id: "text-expander", name: "Text Expander", description: "Create, search, and copy reusable text snippets and email templates locally.", subject: "Study & Teaching", route: "/utilities/text-expander", icon: FileText, component: TextExpanderUtility, recommendations: ["writing-clarity"] },
  { id: "daily-journal", name: "Daily Journal", description: "Write daily reflection entries with optional prompts, stored locally by date.", subject: "Study & Teaching", route: "/utilities/daily-journal", icon: BookOpen, component: DailyJournalUtility, recommendations: ["planner"] },
  { id: "dev-encoding", name: "UUID, Base64 & Timestamp Suite", description: "Generate UUID v4s, encode/decode Base64 and URLs, and convert Unix timestamps.", subject: "General", route: "/utilities/dev-encoding", icon: Code2, component: DevEncodingUtility, recommendations: ["json-studio"] },
  { id: "routine-builder", name: "Routine Builder", description: "Build reusable morning, study, and evening routines with step durations.", subject: "Study & Teaching", route: "/utilities/routine-builder", icon: CheckSquare, component: RoutineBuilderUtility, recommendations: ["pomodoro", "planner"] },
  { id: "meal-planner", name: "Meal & Grocery Planner", description: "Plan weekly meals and manage your grocery checklist locally.", subject: "General", route: "/utilities/meal-planner", icon: CheckSquare, component: MealPlannerUtility, recommendations: ["checklist-builder"] },
  { id: "invoice-studio", name: "Invoice Studio", description: "Create, preview, and download client invoices with line items, tax, and a draft saved on your device.", subject: "Business & Finance", route: "/utilities/invoice-studio", tileSize: "standard", icon: FileSpreadsheet, component: InvoiceStudioUtility, recommendations: ["expense-splitter"] },
  { id: "text-diff", name: "Text Diff Checker", description: "Compare two text blocks line-by-line to spot additions and edits locally.", subject: "General", route: "/utilities/text-diff", icon: FileText, component: TextDiffUtility, recommendations: ["writing-clarity"] },
  { id: "design-helpers", name: "Aspect Ratio & CSS Shadow Studio", description: "Calculate aspect ratios and generate copyable CSS box-shadow rules.", subject: "General", route: "/utilities/design-helpers", icon: Code2, component: DesignHelpersUtility, recommendations: ["color-contrast-studio"] },
  { id: "file-checksum", name: "File Checksum Calculator", description: "Compute local SHA-256, SHA-512, and legacy SHA-1 digests, then compare an expected SHA-256.", subject: "General", route: "/utilities/file-checksum", icon: KeyRound, component: FileChecksumUtility, recommendations: ["password-generator"] },
  { id: "image-converter", name: "Image Compressor & Converter", description: "Resize, compress, and convert PNG, JPEG, and WebP images locally in your browser.", subject: "General", route: "/utilities/image-converter", icon: Crop, component: ImageConverterUtility, recommendations: ["image-redactor"] },
  { id: "cron-builder", name: "Cron Expression Builder", description: "Build and validate five-field cron schedules, preview upcoming local run times, and copy the expression.", subject: "General", route: "/utilities/cron-builder", icon: Clock, component: CronBuilderUtility, recommendations: ["dev-encoding"] },
  { id: "text-tools", name: "Text Case, Sort & Deduplicator", description: "Convert text case, sort lines alphabetically, and remove duplicates.", subject: "General", route: "/utilities/text-tools", icon: Type, component: TextToolsUtility, recommendations: ["text-diff"] },
  { id: "dice-simulator", name: "Dice & Probability Simulator", description: "Roll multi-sided dice (d4–d100) and inspect totals locally.", subject: "General", route: "/utilities/dice-simulator", icon: Sparkles, component: DiceSimulatorUtility, recommendations: ["random-picker"] },
  { id: "screenshot-studio", name: "Screenshot Studio", description: "Frame screenshots with gradient backgrounds, padding, rounded corners, and shadows.", subject: "Study & Teaching", route: "/utilities/screenshot-studio", tileSize: "standard", icon: Crop, component: ScreenshotStudioUtility, recommendations: ["image-redactor", "image-converter"] },
  { id: "pdf-image-converter", name: "PDF to Image & Image to PDF", description: "Render PDF pages to PNG images or combine PNG/JPEG images into a PDF locally.", subject: "Study & Teaching", route: "/utilities/pdf-image-converter", tileSize: "standard", icon: FileStack, component: PdfImageConverterUtility, recommendations: ["pdf-organizer"] },
  { id: "chart-builder", name: "Interactive Chart Builder", description: "Turn CSV data into customizable bar and line charts with SVG export.", subject: "Data & Analysis", route: "/utilities/chart-builder", tileSize: "standard", icon: Activity, component: ChartBuilderUtility, recommendations: ["orvane", "csv-json"] },
  { id: "argument-mapper", name: "Argument Mapper", description: "Organize claims, supporting evidence, objections, and rebuttals with Markdown export.", subject: "Study & Teaching", route: "/utilities/argument-mapper", tileSize: "standard", icon: GitBranch, component: ArgumentMapperUtility, recommendations: ["writing-clarity", "decision-matrix"] },
  { id: "meeting-planner", name: "Meeting Planner", description: "Plan timed meeting agendas, notes, and action items locally with Markdown export.", subject: "Study & Teaching", route: "/utilities/meeting-planner", icon: CalendarDays, component: MeetingPlannerUtility, recommendations: ["planner"] },
  { id: "weekly-budget", name: "Weekly Budget Planner", description: "Allocate weekly income, track expenses, and monitor savings goals locally.", subject: "Business & Finance", route: "/utilities/weekly-budget", icon: Wallet, component: WeeklyBudgetUtility, recommendations: ["subscription-budget", "expense-splitter"] },
  { id: "markdown-table", name: "Markdown Table Generator", description: "Build Markdown tables visually with dynamic rows and columns.", subject: "General", route: "/utilities/markdown-table", icon: FileText, component: MarkdownTableUtility, recommendations: ["markdown-editor"] },
  { id: "svg-optimizer", name: "SVG Optimizer & Favicon", description: "Minify SVG markup and export 64×64 PNG favicons locally in your browser.", subject: "General", route: "/utilities/svg-optimizer", icon: Code2, component: SvgOptimizerUtility, recommendations: ["design-helpers"] },
  { id: "json-schema", name: "JSON Schema Validator", description: "Validate common JSON Schema types, nested properties, required fields, enums, and value bounds locally; reports unsupported keywords.", subject: "General", route: "/utilities/json-schema", icon: Code2, component: JsonSchemaUtility, recommendations: ["json-studio"] },
  { id: "pdf-extractor", name: "PDF Page Extractor", description: "Extract specific page ranges from a PDF into a clean derivative file locally.", subject: "Study & Teaching", route: "/utilities/pdf-extractor", icon: FileStack, component: PdfPageExtractorUtility, recommendations: ["pdf-organizer", "pdf-image-converter"] },
  { id: "sleep-planner", name: "Sleep Cycle Planner", description: "Estimate bedtimes or wake-up times using an adjustable sleep-cycle length.", subject: "General", route: "/utilities/sleep-planner", icon: Clock, component: SleepPlannerUtility, recommendations: ["routine-builder", "pomodoro"] },
  { id: "packing-list", name: "Packing List", description: "Create reusable packing checklists with trip and campus templates locally.", subject: "General", route: "/utilities/packing-list", icon: CheckSquare, component: PackingListUtility, recommendations: ["checklist-builder"] },
  { id: "chore-planner", name: "Chore Planner", description: "Track daily, weekly, and monthly household or dorm chores locally.", subject: "General", route: "/utilities/chore-planner", icon: CheckSquare, component: ChorePlannerUtility, recommendations: ["routine-builder"] },
  { id: "distraction-log", name: "Distraction Log", description: "Log focus interruptions by category and spot your top distraction patterns.", subject: "Study & Teaching", route: "/utilities/distraction-log", icon: ShieldAlert, component: DistractionLogUtility, recommendations: ["pomodoro"] },
  { id: "gift-planner", name: "Gift Planner", description: "Track gift ideas, recipients, budgets, and purchase status locally.", subject: "General", route: "/utilities/gift-planner", icon: Sparkles, component: GiftPlannerUtility, recommendations: ["weekly-budget"] },
  { id: "personal-inventory", name: "Personal Inventory", description: "Track belongings, estimated values, and warranty dates locally.", subject: "General", route: "/utilities/personal-inventory", icon: FileSpreadsheet, component: PersonalInventoryUtility, recommendations: ["weekly-budget"] },
  { id: "barcode-generator", name: "Barcode Generator", description: "Generate scannable SVG barcodes from text or numbers and download them.", subject: "General", route: "/utilities/barcode-generator", icon: Code2, component: BarcodeGeneratorUtility, recommendations: ["qr-generator"] },
  { id: "image-metadata", name: "Image Metadata Viewer & Stripper", description: "Inspect image dimensions and export metadata-free PNG, JPEG, or WebP copies locally.", subject: "General", route: "/utilities/image-metadata", icon: Crop, component: ImageMetadataUtility, recommendations: ["image-cropper"] },
  { id: "batch-renamer", name: "Batch File Renamer", description: "Preview safe filename rules and download renamed files individually or as one ZIP archive.", subject: "General", route: "/utilities/batch-renamer", icon: FileText, component: BatchRenamerUtility, recommendations: ["file-converter"] },
  { id: "responsive-preview", name: "Responsive Design Previewer", description: "Preview local or public web pages at preset and custom viewport dimensions.", subject: "General", route: "/utilities/responsive-preview", icon: Code2, component: ResponsivePreviewUtility, recommendations: ["color-contrast"] },
  { id: "workload-planner", name: "Workload Planner", description: "Compare daily commitments against available hours to spot overloaded days.", subject: "Study & Teaching", route: "/utilities/workload-planner", icon: CalendarClock, component: WorkloadPlannerUtility, recommendations: ["planner", "time-tracker"] },
  { id: "travel-planner", name: "Travel Planner", description: "Organize trip itineraries, locations, and booking notes locally.", subject: "General", route: "/utilities/travel-planner", icon: Globe, component: TravelPlannerUtility, recommendations: ["packing-list"] },
  { id: "home-maintenance", name: "Home Maintenance Tracker", description: "Track recurring home or dorm maintenance tasks, intervals, and next due dates.", subject: "General", route: "/utilities/home-maintenance", icon: CheckSquare, component: HomeMaintenanceUtility, recommendations: ["chore-planner"] },
  { id: "event-planner", name: "Event Planner", description: "Plan events with checklists, guest lists, and RSVP tracking locally.", subject: "General", route: "/utilities/event-planner", icon: CalendarPlus, component: EventPlannerUtility, recommendations: ["planner", "meeting-planner"] },
  { id: "screen-time-journal", name: "Screen Time Journal", description: "Log daily screen time by app and category to track digital habits.", subject: "Study & Teaching", route: "/utilities/screen-time-journal", icon: Timer, component: ScreenTimeJournalUtility, recommendations: ["distraction-log", "pomodoro"] },
  { id: "recipe-studio", name: "Recipe Studio", description: "Save recipes with ingredients, servings, and step-by-step instructions locally.", subject: "General", route: "/utilities/recipe-studio", icon: BookOpenText, component: RecipeStudioUtility, recommendations: ["meal-grocery"] },
  { id: "wardrobe-planner", name: "Wardrobe Planner", description: "Organize clothing items by category and season locally.", subject: "General", route: "/utilities/wardrobe-planner", icon: Sparkles, component: WardrobePlannerUtility, recommendations: ["packing-list"] },
  { id: "family-organizer", name: "Family Organizer", description: "Coordinate household schedules, chores, and shopping lists locally.", subject: "General", route: "/utilities/family-organizer", icon: CalendarDays, component: FamilyOrganizerUtility, recommendations: ["chore-planner", "meal-grocery"] },
  { id: "relationship-manager", name: "Relationship Manager", description: "Track contacts, last check-in dates, and follow-up notes locally.", subject: "General", route: "/utilities/relationship-manager", icon: BookText, component: RelationshipManagerUtility, recommendations: ["event-planner"] },
  { id: "digital-declutter", name: "Digital Decluttering Workspace", description: "Audit inbox, downloads, tabs, and cloud storage with guided checklists.", subject: "General", route: "/utilities/digital-declutter", icon: CheckSquare, component: DigitalDeclutterUtility, recommendations: ["checklist-builder"] },
  { id: "life-dashboard", name: "Life Dashboard", description: "Daily focus, top 3 priorities, energy check-in, and quick tool links.", subject: "General", route: "/utilities/life-dashboard", icon: Activity, component: LifeDashboardUtility, recommendations: ["planner", "pomodoro-timer"] },
  { id: "schedule-poll", name: "Schedule Poll", description: "Compare candidate time slots and vote on the best meeting time.", subject: "Study & Teaching", route: "/utilities/schedule-poll", icon: CalendarClock, component: SchedulePollUtility, recommendations: ["meeting-planner", "timezone-overlap"] },
  { id: "pdf-compressor", name: "PDF Compressor", description: "Optimize PDF structure locally in the browser to reduce file size.", subject: "General", route: "/utilities/pdf-compressor", icon: FileStack, component: PdfCompressorUtility, recommendations: ["pdf-merger", "pdf-extractor"] },
  { id: "image-to-pdf", name: "Image to PDF", description: "Combine PNG or JPEG images into a single downloadable PDF locally.", subject: "General", route: "/utilities/image-to-pdf", icon: Crop, component: ImageToPdfUtility, recommendations: ["pdf-merger", "image-cropper"] },
  { id: "heic-to-jpg", name: "HEIC to JPG", description: "Convert iPhone HEIC and HEIF photos to JPG locally in your browser. No upload required.", subject: "General", route: "/utilities/heic-to-jpg", icon: ArrowLeftRight, component: HeicToJpgUtility, recommendations: ["file-converter"] },
  { id: "file-converter", name: "File Converter", description: "Convert HEIC and other images to JPEG, PNG, or WebP locally in your browser.", subject: "General", route: "/utilities/file-converter", icon: ArrowLeftRight, component: FileConverterUtility, recommendations: ["image-to-pdf", "batch-renamer"] },
  { id: "favicon-generator", name: "Favicon Generator", description: "Generate shape-customized PNG and scalable SVG favicons from text or emoji.", subject: "General", route: "/utilities/favicon-generator", icon: Sparkles, component: FaviconGeneratorUtility, recommendations: ["svg-optimizer"] },
  { id: "duplicate-file-finder", name: "Duplicate File Finder", description: "Detect exact duplicate files locally using SHA-256 hashing.", subject: "General", route: "/utilities/duplicate-file-finder", icon: FileCheck, component: DuplicateFileFinderUtility, recommendations: ["file-checksum", "batch-renamer"] },
  { id: "qr-scanner", name: "QR Code Scanner", description: "Decode QR codes from uploaded images locally in your browser.", subject: "General", route: "/utilities/qr-scanner", icon: QrCode, component: QrScannerUtility, recommendations: ["qr-generator"] },
  { id: "pdf-to-image", name: "PDF to Image", description: "Render PDF pages to downloadable PNG images locally.", subject: "General", route: "/utilities/pdf-to-image", icon: FileStack, component: PdfToImageUtility, recommendations: ["image-to-pdf", "pdf-extractor"] },
  { id: "ocr-scanner", name: "OCR Scanner", description: "Extract text from uploaded images locally in your browser.", subject: "General", route: "/utilities/ocr-scanner", icon: AlignLeft, component: OcrScannerUtility, recommendations: ["pdf-to-image"] },
  { id: "personal-wiki", name: "Personal Wiki", description: "Create interlinked local knowledge pages with [[wikilink]] navigation.", subject: "Study & Teaching", route: "/utilities/personal-wiki", icon: BookOpenText, component: PersonalWikiUtility, recommendations: ["notebook", "markdown-editor"] },
  { id: "api-studio", name: "API Studio", description: "Test REST endpoints with custom methods, headers, and JSON payloads.", subject: "General", route: "/utilities/api-studio", icon: Code2, component: ApiStudioUtility, recommendations: ["json-studio", "json-schema"] },
  { id: "algorithm-visualizer", name: "Algorithm Visualizer", description: "Watch Bubble, Selection, and Insertion Sort step through arrays live.", subject: "Engineering", route: "/utilities/algorithm-visualizer", icon: Activity, component: AlgorithmVisualizerUtility, recommendations: ["boolean-algebra"] },
  { id: "idea-incubator", name: "Idea Incubator", description: "Capture ideas, score Impact vs Effort, and track stages locally.", subject: "Study & Teaching", route: "/utilities/idea-incubator", icon: Sparkles, component: IdeaIncubatorUtility, recommendations: ["decision-matrix", "personal-wiki"] },
  { id: "pricing-simulator", name: "Pricing Simulator", description: "Model SaaS pricing, unit cost, churn, MRR, and LTV interactively.", subject: "Business & Finance", route: "/utilities/pricing-simulator", icon: BadgeDollarSign, component: PricingSimulatorUtility, recommendations: ["business-model-canvas", "kpi-dashboard"] },
  { id: "kpi-dashboard", name: "KPI Dashboard Builder", description: "Track custom KPIs with targets, units, and progress bars locally.", subject: "Business & Finance", route: "/utilities/kpi-dashboard", icon: ChartNoAxesCombined, component: KpiDashboardUtility, recommendations: ["pricing-simulator"] },
  { id: "scenario-planner", name: "Scenario Planner", description: "Compare Best, Base, and Worst case outcomes with probability weights.", subject: "Business & Finance", route: "/utilities/scenario-planner", icon: TrendingUp, component: ScenarioPlannerUtility, recommendations: ["decision-matrix", "pricing-simulator"] },
  { id: "sop-builder", name: "SOP Builder", description: "Create structured Standard Operating Procedures with Markdown export.", subject: "Business & Finance", route: "/utilities/sop-builder", icon: ListTodo, component: SopBuilderUtility, recommendations: ["checklist-builder"] },
  { id: "database-designer", name: "Database Designer", description: "Design relational tables and columns and export CREATE TABLE SQL.", subject: "General", route: "/utilities/database-designer", icon: Database, component: DatabaseDesignerUtility, recommendations: ["sql-scratchpad", "api-studio"] },
  { id: "proposal-builder", name: "Proposal Builder", description: "Build client proposals with scope, pricing line items, and Markdown export.", subject: "Business & Finance", route: "/utilities/proposal-builder", icon: FileText, component: ProposalBuilderUtility, recommendations: ["invoice-studio", "pricing-simulator"] },
  { id: "memory-palace", name: "Memory Palace Builder", description: "Organize spatial memory stations with visual cues and recall quiz mode.", subject: "Study & Teaching", route: "/utilities/memory-palace", icon: BookCopy, component: MemoryPalaceUtility, recommendations: ["flashcards"] },
  { id: "code-playground", name: "Code Studio", description: "Deprecated legacy web-project workbench with isolated preview. New IDE development has moved to Runium.", subject: "General", route: "/utilities/code-playground", tileSize: "expanded", icon: Code2, component: CodeStudioWorkspace, recommendations: ["json-studio", "responsive-preview"] },
  { id: "form-builder", name: "Form Builder", description: "Build custom forms with live preview and JSON schema export.", subject: "General", route: "/utilities/form-builder", icon: ListTodo, component: FormBuilderUtility, recommendations: ["json-schema"] },
  { id: "subtitle-editor", name: "Subtitle Editor", description: "Create and edit timed subtitle cues and export .SRT files.", subject: "General", route: "/utilities/subtitle-editor", icon: AlignLeft, component: SubtitleEditorUtility, recommendations: ["transcription", "teleprompter"] },
  { id: "terminal-trainer", name: "Terminal Trainer", description: "Practice common shell commands in a safe browser-local sandbox.", subject: "Engineering", route: "/utilities/terminal-trainer", icon: Code2, component: TerminalTrainerUtility, recommendations: ["code-playground"] },
  { id: "diagram-studio", name: "Diagram Studio", description: "Create, connect, annotate, save, and export flowcharts and process diagrams.", subject: "General", route: "/utilities/diagram-studio", tileSize: "expanded", icon: Network, component: DiagramStudioUtility, recommendations: ["concept-map", "architecture-designer"] },
  { id: "audio-editor", name: "Audio Studio", description: "Edit, mix, save, and export local audio projects in a multitrack browser workspace.", subject: "Audio", route: "/utilities/audio-editor", tileSize: "expanded", icon: AudioLines, component: AudioStudioWorkspace, recommendations: ["study-radio", "transcription"] },
  { id: "financial-modeling", name: "Financial Modeling Studio", description: "Project 12-month revenue, OpEx, and cash runway interactively.", subject: "Business & Finance", route: "/utilities/financial-modeling", icon: TrendingUp, component: FinancialModelingUtility, recommendations: ["pricing-simulator", "kpi-dashboard"] },
  { id: "spreadsheet-studio", name: "Spreadsheet Studio", description: "Edit multi-sheet grids with arithmetic, cross-sheet references, formulas, and CSV export.", subject: "Data & Analysis", route: "/utilities/spreadsheet-studio", tileSize: "expanded", icon: FileSpreadsheet, component: SpreadsheetStudioUtility, recommendations: ["csv-json", "chart-builder"] },
  { id: "vector-studio", name: "Vector Studio", description: "Create editable vector designs with direct manipulation, layers, persistence, and SVG or PNG export.", subject: "General", route: "/utilities/vector-studio", tileSize: "expanded", icon: Palette, component: VectorStudioUtility, recommendations: ["diagram-studio", "svg-optimizer"] },
  { id: "database-studio", name: "Database Studio", description: "Explore table schemas and run SQL queries locally in your browser.", subject: "Data & Analysis", route: "/utilities/database-studio", tileSize: "expanded", icon: Database, component: DatabaseStudioUtility, recommendations: ["sql-scratchpad", "database-designer"] },
  { id: "notebook-studio", name: "Notebook Studio", description: "Run local Python or JavaScript notebooks with scientific packages, Markdown, plots, and .ipynb files.", subject: "Study & Teaching", route: "/utilities/notebook-studio", tileSize: "expanded", icon: BookOpenText, component: NotebookStudioUtility, recommendations: ["code-playground", "markdown-editor"] },
  { id: "ui-designer", name: "UI Designer", description: "Create device-sized interface artboards with editable UI components.", subject: "General", route: "/utilities/ui-designer", tileSize: "expanded", icon: Crop, component: UiDesignerUtility, recommendations: ["vector-studio", "color-contrast"] },
  { id: "3d-studio", name: "3D Studio", description: "Create, edit, organize, and export browser-based 3D scenes.", subject: "General", route: "/utilities/3d-studio", tileSize: "expanded", icon: Rotate3D, component: ThreeDStudioUtility, recommendations: ["vector-studio", "diagram-studio"] },
  { id: "website-builder", name: "Website Studio", description: "Visual multi-page website editor with nested layouts, responsive preview, and HTML export.", subject: "General", route: "/utilities/website-builder", tileSize: "expanded", icon: Globe, component: WebsiteBuilderUtility, recommendations: ["code-playground", "ui-designer"] },
  { id: "floor-plan-designer", name: "Floor Plan Designer", description: "Arrange desks, beds, sofas, tables, and walls on a 2D room grid.", subject: "General", route: "/utilities/floor-plan-designer", tileSize: "expanded", icon: Crop, component: FloorPlanUtility, recommendations: ["diagram-studio", "3d-studio"] },
  { id: "architecture-designer", name: "Architecture Designer", description: "Map and annotate application components and their connections in saved architecture diagrams.", subject: "Engineering", route: "/utilities/architecture-designer", tileSize: "expanded", icon: Network, component: ArchitectureDesignerUtility, recommendations: ["database-designer", "diagram-studio"] },
];

export function getUtility(id: string): UtilityEntry | undefined {
  return UTILITY_REGISTRY.find(item => item.id === id);
}

export function getContextualUtilityIds(contextIds: readonly string[]): string[] {
  const contexts = new Set(contextIds);
  return UTILITY_REGISTRY.filter(item => item.recommendations.some(context => contexts.has(context))).map(item => item.id);
}

export const utilityStaticParams = UTILITY_REGISTRY.map(item => ({ utilityId: item.id }));
