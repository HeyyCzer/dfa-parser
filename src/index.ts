import type { LfaParams, NamedLfaParams, SavedLfa } from "../src/types";
import fs from "node:fs/promises";

function question(q: string) {
	return new Promise<string>((resolve) => {
		console.log(q);
		const stdin = process.stdin;
		stdin.addListener("data", (d) => {
			resolve(d.toString().trim());
			stdin.removeAllListeners("data");
		});
	})
}

// salva a afd no arquivo
async function saveAFD(params: NamedLfaParams) {
	const filePath = `./data.json`;

	const entry = {
		name: params.name,
		alphabet: Array.from(params.alphabet),
		states: Array.from(params.states),
		initialState: params.initialState,
		finalStates: Array.from(params.finalStates),
		transitions: params.transitions,
	}

	const data = await fs.readFile(filePath, "utf-8")
		.then((content) => {
			const existingData = JSON.parse(content) as SavedLfa[];
			existingData.push(entry);
			return existingData;
		})
		.catch(() => [entry]);

	await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf-8")
}

// builda a afd e retorna num formato padronizado
async function startAFDBuilder(): Promise<LfaParams | null> {
	const alphabetRaw = await question("Insira o alfabeto, separado por vírgula:");
	const alphabet = new Set(alphabetRaw.split(",").map(s => s.trim()));
	if (alphabet.size === 0) {
		console.error("O alfabeto não pode ser vazio.");
		return null;
	}

	const statesRaw = await question("Insira os estados, separados por vírgula.");
	const states = new Set(statesRaw.split(",").map(s => s.trim()));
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
	const finalStates = new Set(finalStatesRaw.split(",").map(s => s.trim()));
	if (finalStates.values().some(s => !states.has(s))) {
		console.error("Todos os estados finais devem estar entre os estados.");
		return null;
	}

	const transitions: LfaParams["transitions"] = {};
	for (const state of states) {
		transitions[state] = {};
		for (const symbol of alphabet) {
			const nextState = (await question(`Transição: δ(${state}, ${symbol}) = ?`)).trim();
			if (!nextState) continue;
			if (!states.has(nextState)) {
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
		transitions,
	}
}

// cria uma nova afd usando o builder e salva no json
async function createAFD() {
	const afd = await startAFDBuilder();
	if (!afd) return null;

	const wantToSave = await question("Deseja salvar a AFD? (s/n)");
	if (wantToSave.toLowerCase() === "s") {
		const name = await question("Insira o nome dessa LFA:");
		if (!name) {
			console.error("O nome não pode ser vazio.");
			return null;
		}
		saveAFD({
			name,
			...afd
		});
	}

	return afd;
}

// carrega o adf do json
async function loadAFD(): Promise<NamedLfaParams | null> {
	const filePath = `./data.json`;
	const data = await fs.readFile(filePath, "utf-8")
		.then((content) => JSON.parse(content) as NamedLfaParams[])
		.catch(() => []);

	if (data.length === 0) {
		console.error("Nenhuma AFD salva encontrada.");
		return null;
	}

	const q = data.map((afd, index) => `[${index + 1}] - ${afd.name}`).join("\n");
	const choiceRaw = await question(`Escolha uma AFD:\n${q}\nDigite 'c' para cancelar.`);
	const choice = parseInt(choiceRaw);
	if (choiceRaw === "c") {
		return null;
	}

	if (isNaN(choice) || choice < 1 || choice > data.length) {
		return loadAFD();
	}

	const entry = data[choice - 1]!;

	return {
		alphabet: new Set(entry.alphabet),
		states: new Set(entry.states),
		initialState: entry.initialState,
		finalStates: new Set(entry.finalStates),
		transitions: entry.transitions,
		name: entry.name,
	}
}

// remove a afd do json
async function deleteAFD() {
	const filePath = `./data.json`;
	const afds = await fs.readFile(filePath, "utf-8")
		.then((content) => JSON.parse(content) as NamedLfaParams[])
		.catch(() => []);

	if (afds.length === 0) {
		console.error("Nenhuma AFD salva encontrada.");
		return;
	}

	const q = afds.map((afd, index) => `[${index + 1}] - ${afd.name}`).join("\n");
	const choiceRaw = await question(`Escolha uma AFD para excluir:\n${q}\nDigite 'c' para cancelar.`);
	const choice = parseInt(choiceRaw);
	if (choiceRaw === "c") {
		return;
	}

	if (isNaN(choice) || choice < 1 || choice > afds.length) {
		return deleteAFD();
	}

	const updatedAFDs = afds.filter((_, index) => index !== choice - 1);
	await fs.writeFile(filePath, JSON.stringify(updatedAFDs, null, 2), "utf-8");
}

// Função para testar uma string em um AFD
// Recebe uma string para ser testada e o AFD a ser utilizado
function testAFDString(str: string, afd: LfaParams): string {
	const { alphabet, initialState, finalStates } = afd;
	let currentState = initialState;

	for (const symbol of str) {
		// vê se o caracter lido pertence ao alfabeto
		if (!alphabet.has(symbol)) {
			// se o símbolo não pertence ao alfabeto, rejeita a string na hora
			return `String rejeitada. O símbolo "${symbol}" não pertence ao alfabeto.`;
		}

		// verifica se tem alguma função de transição para o estado atual e símbolo lido
		const nextState = afd.transitions[currentState]?.[symbol];
		if (!nextState) {
			// se não tiver, rejeita a string imediatamente
			return `String rejeitada. Não há nenhuma transição δ(${currentState}, ${symbol}).`;
		}

		// passa pro próx estado e continua o processo
		console.log(`No estado ${currentState}, leu o símbolo ${symbol} e foi para o estado ${nextState}${finalStates.has(nextState) ? " (estado final)" : ""}.`);
		currentState = nextState;
	}

	// aceita a string caso esteja em um estado final no fim da leitura de todos os símbolos
	if (finalStates.has(currentState))
		return `A cadeia ${str} foi ACEITA pelo autômato.`;

	// rejeita caso chegue no último caracter e o estado atual não seja um estado final
	return `A cadeia ${str} foi REJEITADA pelo autômato. O estado alcançado foi ${currentState}, que não é um estado final.`;
}

let lfaParams: LfaParams | null = null;
async function start() {
	while (true) {
		const q = `
			[1] - Nova AFD
			[2] - Carregar AFD
			[3] - Excluir AFD
			[4] - Testar string
			:sair - Sair
		`.trim().replace(/\t/g, "");

		const choice = await question(q)
		switch (choice) {
			case "1":
				lfaParams = await createAFD();
				break;

			case "2":
				const loadedAFD = await loadAFD();
				if (loadedAFD) {
					lfaParams = loadedAFD;
					console.log(`AFD "${loadedAFD.name}" carregada com sucesso!`);
				}
				break;

			case "3":
				await deleteAFD();
				lfaParams = null;
				console.log("AFD excluída com sucesso! Crie uma nova ou carregue uma existente para continuar testando strings.");
				break;

			case "4":
				const lfaString = await question("Insira a string para testar:");
				if (!lfaParams) {
					console.error("Nenhuma AFD selecionada, crie uma nova ou carregue uma existente.");
					break;
				}

				const result = testAFDString(lfaString, lfaParams);
				console.log(`Resultado: ${result}`);
				break;

			case ":sair":
				process.exit(0);

			default:
				console.error("Opção inválida.");
				break;
		}
	}
}

await start();
process.exit(0);