// Re-export barrel delegating all requests to the sovereign IndependentAIEngine
export {
  buildAcademicSystemInstruction as buildSystemInstruction,
  classifyStudyIntent,
  CORE_ENGINE_NAME,
  getEngineConfiguration,
  IndependentAIEngine,
  normalizeStudyError,
  requestDiagram,
  requestMCQTest,
  requestMindMap,
  requestTimetable,
  streamStudyChat,
  type EngineConfiguration,
  type StudyIntentResult,
} from "../services/independentAIEngine";
