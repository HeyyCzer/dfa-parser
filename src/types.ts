export interface AfdParams {
	alphabet: Set<string>;
	states: Set<string>;
	initialState: string;
	finalStates: Set<string>;
	transitions: Record<string, Record<string, string>>;
}

export interface NamedAfdParams extends AfdParams {
	name: string;
}

export interface SavedAfd {
	name: string;
	alphabet: string[];
	states: string[];
	initialState: string;
	finalStates: string[];
	transitions: Record<string, Record<string, string>>;
}