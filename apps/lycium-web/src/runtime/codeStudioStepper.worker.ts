import Interpreter from "./vendor/js-interpreter-6.0.2.cjs";
import { StudioStepper, type InterpreterConstructor, type StepRequest } from "./codeStudioStepper";
const stepper = new StudioStepper(Interpreter as InterpreterConstructor);
self.onmessage = (event: MessageEvent<StepRequest>) => {
  self.postMessage(stepper.run(event.data));
};
