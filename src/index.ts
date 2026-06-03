import type { AfdParams, NamedAfdParams, SavedAfd } from "../src/types";
import fs from "node:fs/promises";

const DATA_FILE = "./data.json";

// faz a pergunta pro usuário e espera uma resposta
function question(q: string) {
	return new Promise<string>((resolve) => {
		console.log(q);

		const stdin = process.stdin;
		const handler = (d: Buffer) => {
			stdin.removeListener("data", handler);
			resolve(d.toString().trim());
		};
		stdin.addListener("data", handler);
	});
}

// lê todas as AFDs salvas do arquivo, retorna vazio se nenhuma
async function readSavedAFDs(): Promise<SavedAfd[]> {
	return fs.readFile(DATA_FILE, "utf-8")
		.then((content) => JSON.parse(content) as SavedAfd[])
		.catch(() => []);
}

// salva a lista de AFDs no arquivo
async function writeSavedAFDs(afds: SavedAfd[]): Promise<void> {
	await fs.writeFile(DATA_FILE, JSON.stringify(afds, null, 2), "utf-8");
}

// transforma uma AFD salva para o formato usado em execução (array -> set)
function toRuntime(entry: SavedAfd): NamedAfdParams {
	return {
		name: entry.name,
		alphabet: new Set(entry.alphabet),
		states: new Set(entry.states),
		initialState: entry.initialState,
		finalStates: new Set(entry.finalStates),
		transitions: entry.transitions,
	};
}

// transforma uma AFD para o formato salvo (set -> array)
function toSaved(params: NamedAfdParams): SavedAfd {
	return {
		name: params.name,
		alphabet: Array.from(params.alphabet),
		states: Array.from(params.states),
		initialState: params.initialState,
		finalStates: Array.from(params.finalStates),
		transitions: params.transitions,
	};
}

// salva uma AFD nova, anexando à lista existente
async function saveAFD(params: NamedAfdParams) {
	const afds = await readSavedAFDs();
	afds.push(toSaved(params));
	await writeSavedAFDs(afds);
}

// mostra o menu de AFDs salvas e pede para escolher uma
async function chooseSavedAFD(action: string): Promise<number | null> {
	const afds = await readSavedAFDs();
	if (afds.length === 0) {
		console.error("Nenhuma AFD salva encontrada.");
		return null;
	}

	const menu = afds.map((afd, i) => `[${i + 1}] - ${afd.name}`).join("\n");
	const choiceRaw = await question(`Escolha uma AFD ${action}:\n${menu}\nDigite 'c' para cancelar.`);
	if (choiceRaw === "c") return null;

	const choice = parseInt(choiceRaw);
	if (isNaN(choice) || choice < 1 || choice > afds.length) {
		console.error("Opção inválida, tente novamente.");
		return chooseSavedAFD(action);
	}

	return choice - 1;
}

// cria uma AFD, parte por parte
async function startAFDBuilder(): Promise<AfdParams | null> {
	const alphabetRaw = await question("Insira o alfabeto, separado por vírgula:");
	const alphabet = new Set(alphabetRaw.split(",").map(s => s.trim()).filter(Boolean));
	if (alphabet.size === 0) {
		console.error("O alfabeto não pode ser vazio.");
		return null;
	}

	const statesRaw = await question("Insira os estados, separados por vírgula.");
	const states = new Set(statesRaw.split(",").map(s => s.trim()).filter(Boolean));
	if (states.size === 0) {
		console.error("Os estados não podem ser vazios.");
		return null;
	}

	const initialState = await question("Insira o estado inicial.");
	if (!states.has(initialState)) {
		console.error("O estado inicial deve estar entre os estados.");
		return null;
	}

	const finalStatesRaw = await question("Insira os estados finais, separados por vírgula.");
	const finalStates = new Set(finalStatesRaw.split(",").map(s => s.trim()).filter(Boolean));
	if ([...finalStates].some(s => !states.has(s))) {
		console.error("Todos os estados finais devem estar entre os estados.");
		return null;
	}

	const transitions: AfdParams["transitions"] = {};
	for (const state of states) {
		transitions[state] = {};
		for (const symbol of alphabet) {
			const nextState = (await question(`Transição: δ(${state}, ${symbol}) = ?`));
			if (!nextState || !states.has(nextState)) {
				console.error("O estado de destino deve estar entre os estados.");
				return null;
			}

			transitions[state][symbol] = nextState;
		}
	}

	return {
		alphabet,
		states,
		initialState,
		finalStates,
		transitions
	};
}

// cria uma nova AFD e salva se o usuário quiser
async function createAFD() {
	console.clear();

	const afd = await startAFDBuilder();
	if (!afd) return null;

	const wantToSave = await question("Deseja salvar a AFD? (s/n)");
	if (wantToSave.toLowerCase() === "s") {
		const name = await question("Insira o nome dessa AFD:");
		if (!name) {
			console.error("O nome não pode ser vazio.");
			return null;
		}
		await saveAFD({ name, ...afd });
	}

	return afd;
}

// carrega uma AFD salva escolhida pelo usuário
async function loadAFD(): Promise<NamedAfdParams | null> {
	console.clear();

	const index = await chooseSavedAFD("para carregar");
	if (index === null) return null;

	const afds = await readSavedAFDs();
	return toRuntime(afds[index]!);
}

// remove uma AFD salva escolhida pelo usuário
async function deleteAFD(): Promise<boolean> {
	console.clear();

	const index = await chooseSavedAFD("para excluir");
	if (index === null) return false;

	const afds = await readSavedAFDs();
	afds.splice(index, 1);
	await writeSavedAFDs(afds);
	return true;
}

// testa uma cadeia em uma AFD aplicando a função de transição simbolo por simbolo
// retorna uma mensagem se foi aceita/recusada com motivo
function testAFDString(str: string, afd: AfdParams): string {
	const { alphabet, initialState, finalStates } = afd;
	let currentState = initialState;

	// mostrar infos da AFD
	console.clear();
	console.log(`Testando a cadeia "${str}" na AFD:`);
	console.log(`Alfabeto: {${[...alphabet].join(", ")}}`);
	console.log(`Estados: {${[...afd.states].join(", ")}}`);
	console.log(`Estado inicial: ${initialState}`);
	console.log(`Estados finais: {${[...finalStates].join(", ")}}`);
	console.log("Transições:");
	for (const [state, trans] of Object.entries(afd.transitions)) {
		for (const [symbol, next] of Object.entries(trans)) {
			console.log(`  δ(${state}, ${symbol}) = ${next}`);
		}
	}

	console.log("");

	// cadeia vazia: não tem símbolos pra ler
	// aceita se o estado inicial for final
	if (str.length === 0) {
		console.log("Cadeia vazia (ε): nenhum símbolo a processar.");
		return finalStates.has(initialState)
			? `A cadeia vazia (ε) foi ACEITA pelo autômato, pois o estado inicial "${initialState}" é final.`
			: `A cadeia vazia (ε) foi REJEITADA pelo autômato, pois o estado inicial "${initialState}" não é final.`;
	}

	for (const symbol of str) {
		// rejeita imediatamente se o símbolo lido não pertence ao alfabeto
		if (!alphabet.has(symbol)) {
			return `Cadeia rejeitada. O símbolo "${symbol}" não pertence ao alfabeto.`;
		}

		// busca transição (estadoAtual, símbolo)
		const nextState = afd.transitions[currentState]?.[symbol];
		if (!nextState) {
			// se não tiver transição definida -> cadeia rejeitada
			return `Cadeia rejeitada. Não há transição δ(${currentState}, ${symbol}).`;
		}

		console.log(`No estado ${currentState}, leu "${symbol}" e foi para ${nextState}${finalStates.has(nextState) ? " (estado final)" : ""}.`);
		currentState = nextState;
	}

	// após ler toda a cadeia, aceita se parou em estado final
	if (finalStates.has(currentState))
		return `A cadeia "${str}" foi ACEITA pelo autômato.`;

	return `A cadeia "${str}" foi REJEITADA pelo autômato. O estado alcançado foi ${currentState}, que não é final.`;
}

// menu principal de interação
let afdParams: AfdParams | null = null;
async function start() {
	while (true) {
		const menu = `
			[1] - Nova AFD
			[2] - Carregar AFD
			[3] - Excluir AFD
			[4] - Testar cadeia
			s - Sair
		`.replace(/\t/g, "");

		const choice = await question(menu);
		switch (choice) {
			case "1":
				afdParams = await createAFD();
				break;

			case "2": {
				const loaded = await loadAFD();
				if (loaded) {
					afdParams = loaded;
					console.log(`AFD "${loaded.name}" carregada com sucesso!`);
				}
				break;
			}

			case "3": {
				const deleted = await deleteAFD();
				if (deleted) {
					afdParams = null;
					console.log("AFD excluída com sucesso! Crie ou carregue outra para continuar testando.");
				}
				break;
			}

			case "4": {
				if (!afdParams) {
					console.error("Nenhuma AFD selecionada. Crie uma nova ou carregue uma existente.");
					break;
				}
				const input = await question("Insira a cadeia para testar (Enter sem texto = cadeia vazia):");
				const result = testAFDString(input, afdParams);
				console.log(`Resultado: ${result}`);
				break;
			}

			case "s":
				process.exit(0);

			default:
				console.error("Opção inválida.");
				break;
		}
	}
}

await start();
process.exit(0);
