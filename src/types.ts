export interface LfaParams {
	alphabet: Set<string>;
	states: Set<string>;
	initialState: string;
	finalStates: Set<string>;
	transitions: Record<string, Record<string, string>>;
}

export interface NamedLfaParams extends LfaParams {
	name: string;
}

export interface SavedLfa {
	name: string;
	alphabet: string[];
	states: string[];
	initialState: string;
	finalStates: string[];
	transitions: Record<string, Record<string, string>>;
}