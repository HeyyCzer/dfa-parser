# Implementação de um AFD (Autômato Finito Determinístico)

Trabalho da disciplina de **Linguagens Formais e Autômatos (LFA)**.
Aplicação de linha de comando, escrita em **TypeScript** e executada com o runtime **Bun**, que permite **criar, salvar, carregar, excluir e testar** Autômatos Finitos Determinísticos.

---

## 1. O que é um AFD

Um **Autômato Finito Determinístico** é definido formalmente por uma 5-upla:

> M = (Q, Σ, δ, q₀, F)

| Símbolo | Significado | No código |
|---------|-------------|-----------|
| **Q**  | Conjunto finito de **estados** | `states: Set<string>` |
| **Σ**  | **Alfabeto** (conjunto finito de símbolos) | `alphabet: Set<string>` |
| **δ**  | **Função de transição** δ: Q × Σ → Q | `transitions: Record<estado, Record<símbolo, estado>>` |
| **q₀** | **Estado inicial** (q₀ ∈ Q) | `initialState: string` |
| **F**  | Conjunto de **estados finais** (F ⊆ Q) | `finalStates: Set<string>` |

**Determinístico** significa que, para cada par (estado, símbolo), existe **no máximo uma** transição. O autômato lê a cadeia símbolo a símbolo, mudando de estado conforme δ, e **aceita** a cadeia se terminar a leitura em um estado final.

---

## 2. Modelagem utilizada

Os tipos estão em [src/types.ts](src/types.ts):

- **`LfaParams`** — a AFD na forma de **execução** (usa `Set` para Q, Σ e F, pois consultas de pertinência `has()` são O(1)).
- **`SavedLfa`** — a AFD na forma **serializável** para o JSON (usa arrays, pois `Set` não é representável em JSON).
- **`NamedLfaParams`** — uma `LfaParams` com `name`, usada nos menus.

A conversão entre as duas formas é feita por `toRuntime()` (arrays → Sets) e `toSaved()` (Sets → arrays) em [src/index.ts](src/index.ts), evitando casts incorretos.

A **função de transição** é representada como um dicionário aninhado:

```ts
transitions["q0"]["a"] = "q1"   // δ(q0, a) = q1
```

Se uma combinação (estado, símbolo) **não existe** no dicionário, não há transição definida → a cadeia é **rejeitada**.

---

## 3. Como executar

Pré-requisito: [Bun](https://bun.sh) instalado.

```bash
bun install      # instala dependências de desenvolvimento
bun src/index.ts # inicia a aplicação
```

Ao iniciar, aparece o menu:

```
[1] - Nova AFD
[2] - Carregar AFD
[3] - Excluir AFD
[4] - Testar cadeia
:sair - Sair
```

Fluxo típico da demonstração:
1. **[2] Carregar AFD** → escolher uma das AFDs já salvas em `data.json`.
2. **[4] Testar cadeia** → digitar a cadeia e ver o passo a passo da execução.

---

## 4. Núcleo do algoritmo

A função `testAFDString(str, afd)` em [src/index.ts](src/index.ts) implementa a simulação:

```
1. estadoAtual ← estadoInicial
2. Se a cadeia é vazia (ε):
       aceita se estadoInicial ∈ F, senão rejeita
3. Para cada símbolo c da cadeia:
       a. se c ∉ Σ            → REJEITA (símbolo inválido)
       b. próximo ← δ(estadoAtual, c)
       c. se próximo não existe → REJEITA (sem transição)
       d. estadoAtual ← próximo
4. Ao fim: aceita se estadoAtual ∈ F, senão rejeita
```

A cada transição o programa imprime a linha
`No estado X, leu "c" e foi para Y`, tornando a execução **visível e auditável** durante a apresentação.

---

## 5. Correção dos critérios da rubrica

| Critério | Onde é atendido |
|----------|-----------------|
| Define Q, Σ, q₀, F, δ | `types.ts` + builder em `startAFDBuilder()` |
| Função de transição **determinística** | dicionário aninhado, um único destino por (estado, símbolo) |
| Processa cadeias **aceitas/rejeitadas** | `testAFDString()` |
| Trata **cadeia vazia (ε)** | bloco explícito `if (str.length === 0)` |
| Trata **símbolos inválidos** | checagem `alphabet.has(symbol)` |
| Trata **configurações incorretas** | validações no builder (estado inicial/final fora de Q, alfabeto vazio etc.) |
| Permite **configurar vários AFDs** | criação, persistência e seleção via menu |
| **Modularidade** / sem duplicação | leitura/escrita do JSON centralizadas em `readSavedAFDs`/`writeSavedAFDs` |

---

## 6. AFDs de exemplo (para a apresentação)

Já incluídos em `data.json`:

### `qtd-par-de-a (aceita vazia)`
Aceita cadeias com **quantidade par** de `a` (b's são ignorados).
Demonstra o tratamento da **cadeia vazia (ε)**, pois zero `a` é par e o estado inicial `par` é final.

- Σ = {a, b}, Q = {par, impar}, q₀ = `par`, F = {`par`}
- δ(par,a)=impar, δ(par,b)=par, δ(impar,a)=par, δ(impar,b)=impar

| Cadeia | Resultado | Motivo |
|--------|-----------|--------|
| `` (ε) | **ACEITA** | zero `a` é par; estado inicial é final |
| `aa`   | **ACEITA** | dois `a` |
| `abba` | **ACEITA** | dois `a` |
| `a`    | **REJEITA** | um `a` (ímpar) → para em `impar` |
| `x`    | **REJEITA** | símbolo `x` ∉ Σ |

### `termina-em-b`
Aceita cadeias sobre {a, b} que **terminam com `b`**.

| Cadeia | Resultado |
|--------|-----------|
| `b`, `ab`, `aab`, `abab` | **ACEITA** |
| `a`, `ba`, `` (ε) | **REJEITA** |

### `abc-sequencia`
Aceita cadeias que começam com a sequência `abc` (e seguem com `c`'s).

| Cadeia | Resultado |
|--------|-----------|
| `abc`, `abcc` | **ACEITA** |
| `ab`, `abca`, `xyz` | **REJEITA** |

---

## 7. Roteiro sugerido de apresentação

1. **Conceito** — explicar a 5-upla (Q, Σ, δ, q₀, F) e o que é determinismo.
2. **Modelagem** — mostrar `types.ts` e como cada parte da 5-upla vira código.
3. **Execução** — carregar `qtd-par-de-a` e testar, nesta ordem:
   - cadeia vazia (Enter sem texto) → **aceita ε**;
   - `aa` → **aceita**;
   - `a` → **rejeita** (estado não final);
   - `x` → **rejeita** (símbolo inválido).
4. **Interpretação** — ler em voz alta o passo a passo impresso (estado → símbolo → próximo estado).

---

## 8. Estrutura do projeto

```
.
├── src/
│   ├── index.ts   # menu, persistência e simulação do AFD
│   └── types.ts   # definição dos tipos (a 5-upla)
├── data.json      # AFDs salvos (exemplos para a demo)
├── package.json
└── README.md
```
