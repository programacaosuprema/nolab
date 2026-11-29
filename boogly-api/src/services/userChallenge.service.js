import { UserChallenge } from "../models/userChallenge.model.js";
import { Challenge } from "../models/challenge.model.js";
import mongoose from "mongoose";
import { ExecutionEngine } from "../utils/executionEngine.js";
import translate from "../utils/translate.js";
import validateExecutionRules from "../utils/executionRules.js";

function flattenCommands(commands = []) {
  const result = [];

  for (const command of commands) {
    result.push(command);

    if (Array.isArray(command.body)) {
      result.push(...flattenCommands(command.body));
    }

    if (Array.isArray(command.then)) {
      result.push(...flattenCommands(command.then));
    }

    if (Array.isArray(command.else)) {
      result.push(...flattenCommands(command.else));
    }
  }

  return result;
}

export const registerAbandonment = async (userId, challengeId) => {
  return registerAttempt(userId, challengeId);
};

export const recordChallengeResult = async (userId, challengeId, success) => {
  const attempt = await registerAttempt(userId, challengeId);

  if (success) {
    return await markAsCompleted(userId, challengeId);
  }

  return attempt;
};

// REGISTRAR TENTATIVA
export const registerAttempt = async (userId, challengeId) => {
  const now = new Date();

  return await UserChallenge.findOneAndUpdate(
    { userId, challengeId },
    {
      $inc: { attempts: 1 },
      $setOnInsert: {
        status: "attempted",
        startedAt: now,
      },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
    },
  );
};

// MARCAR COMO CONCLUÍDO
export const markAsCompleted = async (userId, challengeId) => {
  const now = new Date();

  const progress = await UserChallenge.findOneAndUpdate(
    { userId, challengeId },
    {
      $setOnInsert: {
        attempts: 0,
        startedAt: now,
        status: "attempted",
      },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
    },
  );

  // Não sobrescreve a primeira conclusão
  if (progress.status === "completed") {
    return progress;
  }

  progress.status = "completed";

  if (!progress.completedAt) {
    progress.completedAt = now;
  }

  return await progress.save();
};

// CONSULTAR PROGRESSO
export const getUserProgress = async (userId, challengeId) => {
  return await UserChallenge.findOne({
    userId,
    challengeId,
  }).lean();
};

//  SERVICE PRINCIPAL
export const submitChallengeService = async ({
  id,
  commandsRaw,
  usedBlocks = [],
  userId,
}) => {
  const challenge = await findChallengeByIdOrPublicId(id);
  if (!challenge) {
    throw new Error("Desafio não encontrado");
  }

  const engine = new ExecutionEngine();

  // Todos os blocos enviados pelo Blockly
  const program = Array.isArray(commandsRaw) ? commandsRaw : [];

  const allCommands = flattenCommands(program);

  const normalized = engine.normalize(allCommands);

  const blocksForValidation = usedBlocks.length ? usedBlocks : allCommands;

  const allUsedTypes = new Set(blocksForValidation.map((block) => block.type));

  if (Array.isArray(challenge.requiredBlocks)) {
    for (const rule of challenge.requiredBlocks) {
      const count = blocksForValidation.filter(
        (block) => block.type === rule.type,
      ).length;

      if (count < (rule.min ?? 1)) {
        return {
          success: false,
          message: `Use o bloco obrigatório: ${translate(rule.type)}`,
          output: [],
          steps: [],
        };
      }
    }
  }

  const usedTypes = allUsedTypes;

  if (
    Array.isArray(challenge.forbiddenBlocks) &&
    challenge.forbiddenBlocks.length > 0
  ) {
    for (const forbidden of challenge.forbiddenBlocks) {
      if (usedTypes.has(forbidden)) {
        return {
          success: false,
          message: `Você não pode usar o bloco: ${translate(forbidden)}`,
          output: [],
          steps: [],
        };
      }
    }
  }

  const execError = validateExecutionRules(
    normalized,
    challenge.executionRules,
  );

  if (execError) {
    return {
      success: false,
      message: execError,
      output: [],
      steps: [],
    };
  }

  const testCases = challenge.testCases || [];
  if (!testCases.length) {
    throw new Error("Desafio sem casos de testes");
  }

  let aggregated = {
    success: true,
    message: "Correto 🎉",
    output: null,
    expected: null,
    steps: null,
  };

  const userInsertedVals = normalized
    .filter((c) => /insert|enqueue|push/i.test(c.type))
    .map((c) => c.value);

  for (const testCase of testCases) {
    const startState =
      userInsertedVals.length > 0
        ? []
        : Array.isArray(testCase.input)
          ? [...testCase.input]
          : [];

    engine.reset(startState);

    const steps = engine.run(program);

    // DEBUG DO EXECUTION ENGINE
    /*console.log("Comandos normalizados:", normalized);
    console.log("Variáveis:", engine.variables);
    console.log("Estado final:", engine.state);
    console.log("Steps:", JSON.stringify(steps, null, 2));*/
    const finalState = [...engine.state];

    const passed =
      JSON.stringify(finalState) === JSON.stringify(testCase.expectedOutput);

    if (!passed) {
      aggregated = {
        success: false,
        message: "Incorreto ❌",
        expected: testCase.expectedOutput,
        output: finalState,
        steps,
      };
      break;
    }

    aggregated.steps = steps;
    aggregated.output = finalState;
  }

  // Incrementa o contador global
  await Challenge.updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } });

  let userChallengeDoc = null;

  // Registra o resultado do usuário autenticado
  if (userId) {
    userChallengeDoc = await recordChallengeResult(
      userId,
      challenge._id,
      aggregated.success,
    );
  }

  return {
    ...aggregated,

    userAttempt: userChallengeDoc
      ? {
          status: userChallengeDoc.status,
          attempts: userChallengeDoc.attempts,
          startedAt: userChallengeDoc.startedAt,
          completedAt: userChallengeDoc.completedAt,
        }
      : null,
  };
};

async function findChallengeByIdOrPublicId(id) {
  if (!id) return null;

  let challenge = null;

  if (mongoose.Types.ObjectId.isValid(id)) {
    challenge = await Challenge.findById(id);
  }

  if (!challenge) {
    challenge = await Challenge.findOne({ publicId: id });
  }

  return challenge;
}
