import { StepState } from "../../utils/analysis-pipeline";

export interface TimelineStep {
    id: string;
    label: string;
    description?: string;
    state: StepState;
}