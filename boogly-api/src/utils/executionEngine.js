
export class ExecutionEngine {
  constructor(startState = []) {
    this.maxOperations = 10000;
    this.reset(startState);
  }

  // RESOLVE EXPRESSÕES
  resolveValue(value) {
    if (value === null || value === undefined) {
      return value;
    }

    if (typeof value !== "object") {
      return value;
    }

    switch (value.type) {
      case "variable": {
        if (!Object.hasOwn(this.variables, value.name)) {
          throw new Error(
            `Variável não definida: ${value.name}`
          );
        }

        return this.variables[value.name];
      }

      case "base_compare":
        return this.evaluateCondition(value);

      default:
        throw new Error(
          `Expressão não suportada: ${value.type}`
        );
    }
  }

  // AVALIA COMPARAÇÕES
  evaluateCondition(condition) {
    if (!condition) {
      throw new Error("Condição não informada.");
    }

    const left = this.resolveValue(condition.left);
    const right = this.resolveValue(condition.right);

    switch (condition.operator) {
      case ">":
        return left > right;

      case ">=":
        return left >= right;

      case "<":
        return left < right;

      case "<=":
        return left <= right;

      case "==":
      case "===":
        return left === right;

      case "!=":
      case "!==":
        return left !== right;

      default:
        throw new Error(
          `Operador inválido: ${condition.operator}`
        );
    }
  }

  // REMOVE BLOCOS AUXILIARES
  normalize(commands = []) {
    const skipTypes = new Set([
      "base_number",
      "base_text",
      "base_variable",
      "base_not",
      "base_arithmetic",
      "base_compare",

      "list_container",
      "list_fixed",

      "queue_container",
      "queue_fixed",

      "stack_container",
      "stack_fixed",
    ]);

    return commands.filter(
      (command) => !skipTypes.has(command.type)
    );
  }

  // LIMITE DE EXECUÇÃO
  checkExecutionLimit() {
    this.operations++;

    if (this.operations > this.maxOperations) {
      throw new Error(
        "Limite de operações excedido."
      );
    }
  }

  // EXECUTA UMA SEQUÊNCIA
  executeCommands(commands = []) {
    const normalized = this.normalize(commands);

    for (const command of normalized) {
      this.executeCommand(command);
    }
  }

  // EXECUTA UM COMANDO
  executeCommand(cmd) {
    this.checkExecutionLimit();

    switch (cmd.type) {
      // BLOCO PRINCIPAL
      case "list_run_program":
      case "queue_run_program":
      case "stack_run_program": {
        this.executeCommands(cmd.body || []);
        break;
      }

      // ATRIBUIÇÃO
      case "base_input": {
        if (
          typeof cmd.variable !== "string" ||
          !cmd.variable.trim()
        ) {
          throw new Error(
            "Variável não informada."
          );
        }

        const value = this.resolveValue(cmd.value);

        if (value === null || value === undefined) {
          throw new Error(
            `Valor inválido para ${cmd.variable}`
          );
        }

        this.variables[cmd.variable] = value;

        break;
      }

      // LAÇOS DE REPETIÇÃO
      case "list_for_each":
      case "queue_for_each":
      case "stack_for_each": {
        if (!cmd.variable) {
          throw new Error(
            "Variável de iteração não informada."
          );
        }

        // Percorre uma cópia da estrutura original
        const snapshot = [...this.state];

        for (const item of snapshot) {
          this.checkExecutionLimit();

          this.variables[cmd.variable] = item;

          this.executeCommands(cmd.body || []);
        }

        break;
      }

      // CONDICIONAIS
      case "base_if":
      case "base_if_else": {
        const result = this.evaluateCondition(
          cmd.condition
        );

        if (result) {
          this.executeCommands(cmd.then || []);
        } else if (cmd.type === "base_if_else") {
          this.executeCommands(cmd.else || []);
        }

        break;
      }

      // INSERÇÃO
      case "list_insert":
      case "insert":
      case "enqueue":
      case "push": {
        const value = this.resolveValue(cmd.value);

        if (value === undefined || value === null) {
          throw new Error(
            "Valor de inserção inválido."
          );
        }

        this.state.push(value);

        break;
      }

      // REMOÇÃO DO INÍCIO
      case "list_remove_first":
      case "remove_first":
      case "dequeue":
      case "pop_front":
        this.state.shift();
        break;

      // REMOÇÃO DO FINAL
      case "list_remove_last":
      case "remove_last":
      case "pop":
        this.state.pop();
        break;

      // INVERSÃO
      case "list_invert":
      case "invert":
        this.state.reverse();
        break;

      // CONSULTAS
      case "list_get":
      case "list_index":
      case "list_size":
      case "peek":
      case "queue_front":
      case "stack_peek":
        break;

      default:
        throw new Error(
          `Comando não suportado: ${cmd.type}`
        );
    }

    this.addStep(cmd);
  }

  // REGISTRA HISTÓRICO
  addStep(cmd) {
    this.steps.push({
      command: cmd,
      state: [...this.state],
      variables: { ...this.variables },
    });
  }

  // EXECUTA O PROGRAMA
  run(commands = []) {
    this.executeCommands(commands);

    return this.steps;
  }

  // REINICIA O MOTOR
  reset(startState = []) {
    this.state = Array.isArray(startState)
      ? [...startState]
      : [];

    this.steps = [];
    this.variables = Object.create(null);
    this.operations = 0;
  }
}
