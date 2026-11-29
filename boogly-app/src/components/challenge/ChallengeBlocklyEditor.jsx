import React, { useEffect, useRef, useState } from 'react';
import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import 'blockly/javascript';

// blocos (igual ao principal)
import '../../blockly/blocks/stackBlocks';
import '../../blockly/blocks/queueBlocks';
import '../../blockly/blocks/listBlocks';
import '../../blockly/blocks/baseBlocks';

import { javascriptGenerator } from 'blockly/javascript';
import { generateC } from '../../blockly/generators/c_language/CGenerateDispatcher';

import { useTheme } from '../../theme/useTheme';
import { useError } from '../../error/hooks/useError';

import CodePanel from '../panels/CodePanel';

import SimulatorPanel from '../simulator/components/SimulatorPanel';

import { normalizeError } from '../../error/utils/normalizeError';

import { playSound } from '../../utils/soundManager';

import { CategoryButton } from '../ui/CategoryButton';

import * as PtBr from 'blockly/msg/pt-br';

function detectStructureFromToolbox(toolbox) {
  if (!toolbox) return 'list';
  if (toolbox.list) return 'list';
  if (toolbox.queue) return 'queue';
  if (toolbox.stack) return 'stack';
  return 'list';
}

function getToolboxForCategory(toolbox, category) {
  if (!toolbox) return null;
  return (
    toolbox[category] ||
    toolbox.list ||
    toolbox.queue ||
    toolbox.stack ||
    toolbox
  );
}

function resolveValueFromBlock(block) {
  if (!block) return null;

  switch (block.type) {
    case 'base_variable': {
      const name = block.getFieldValue('VAR');

      return {
        type: 'variable',
        name,
      };
    }

    case 'base_compare': {
      return {
        type: 'base_compare',
        operator: block.getFieldValue('OP'),
        left: resolveValueFromBlock(block.getInputTargetBlock('A')),
        right: resolveValueFromBlock(block.getInputTargetBlock('B')),
      };
    }

    default:
      break;
  }

  // Valores constantes
  const candidates = ['VALUE', 'NUM', 'NUMBER', 'VALUE_NUM', 'VAL'];

  for (const field of candidates) {
    const value = block.getFieldValue?.(field);

    if (value !== undefined && value !== null) {
      const number = Number(value);

      return Number.isNaN(number) ? value : number;
    }
  }

  // Fallback para constantes numéricas
  const generated = javascriptGenerator.blockToCode(block);

  const code = Array.isArray(generated) ? generated[0] : generated;

  if (typeof code === 'string') {
    const text = code.trim();

    if (/^-?\d+(\.\d+)?$/.test(text)) {
      return Number(text);
    }
  }

  return null;
}

function extractCommandsFromWorkspace(ws) {
  const usedBlocks = ws.getAllBlocks(false).map((block) => ({
    type: block.type,
  }));

  function extractChain(firstBlock) {
    const commands = [];

    let block = firstBlock;

    while (block) {
      const command = extractBlock(block);

      if (command) {
        commands.push(command);
      }

      block = block.getNextBlock?.();
    }

    return commands;
  }

  function extractBlock(block) {
    if (!block) return null;

    const type = block.type;

    switch (type) {
      // ATRIBUIÇÃO
      case 'base_input': {
        const variableBlock = block.getInputTargetBlock('VARIABLE');

        const variable = variableBlock?.getFieldValue('VAR');

        if (!variable) {
          throw new Error('Variável de atribuição não informada.');
        }

        return {
          type,
          variable,
          value: resolveValueFromBlock(block.getInputTargetBlock('VALUE')),
        };
      }

      // LAÇOS
      case 'list_for_each':
      case 'queue_for_each':
      case 'stack_for_each': {
        const variableBlock = block.getInputTargetBlock('VARIABLE');

        const variable = variableBlock?.getFieldValue('VAR');

        if (!variable) {
          throw new Error('Variável de iteração não informada.');
        }

        return {
          type,
          variable,
          structureName:
            block.getFieldValue('LIST') ??
            block.getFieldValue('QUEUE') ??
            block.getFieldValue('STACK'),

          body: extractChain(block.getInputTargetBlock('DO')),
        };
      }

      // CONDICIONAIS
      case 'base_if':
      case 'base_if_else': {
        const condition = resolveValueFromBlock(
          block.getInputTargetBlock('CONDITION')
        );

        if (!condition) {
          throw new Error('Condição não informada.');
        }

        return {
          type,
          condition,

          then: extractChain(block.getInputTargetBlock('DO')),

          else: extractChain(block.getInputTargetBlock('ELSE')),
        };
      }

      // BLOCOS DE EXECUÇÃO
      case 'list_run_program':
      case 'queue_run_program':
      case 'stack_run_program': {
        const body = [];

        for (const input of block.inputList || []) {
          const child = input.connection?.targetBlock();

          if (child && !child.outputConnection) {
            body.push(...extractChain(child));
          }
        }

        return {
          type,
          body,
        };
      }

      // DEMAIS COMANDOS
      default: {
        let value =
          block.getFieldValue?.('VALUE') ??
          block.getFieldValue?.('NUM') ??
          null;

        if (value !== null) {
          const number = Number(value);

          if (!Number.isNaN(number)) {
            value = number;
          }
        }

        if (value === null) {
          value = resolveValueFromBlock(block.getInputTargetBlock('VALUE'));
        }

        return {
          type,
          value,
        };
      }
    }
  }

  const commands = [];

  for (const block of ws.getTopBlocks(true)) {
    commands.push(...extractChain(block));
  }

  return {
    commands,
    usedBlocks,
  };
}

export default function ChallengeBlocklyEditor({
  toolbox,
  structure: propStructure,
  setBlockCount,
  onRun: onRun,
}) {
  const blocklyDiv = useRef(null);
  const workspaceRef = useRef(null);

  const { theme } = useTheme();
  const { showError } = useError();

  const [category, setCategory] = useState(null);
  const [toolboxVisible, setToolboxVisible] = useState(true);
  const [blockCountLocal, setBlockCountLocal] = useState(0);
  const [view, setView] = useState('editor');
  const [localCCode, setLocalCCode] = useState('');
  const [localDSLCode, setLocalDSLCode] = useState('');

  const detectedStructure =
    propStructure || detectStructureFromToolbox(toolbox);

  const [isRunning, setIsRunning] = useState(false);

  const categoriesByStructure = {
    list: [
      ['list', 'Lista'],
      ['variables', 'Variáveis'],
      ['conditions', 'Condições'],
      ['loops', 'Laços'],
      ['state', 'Estado'],
      ['sort', 'Ordenação'],
    ],
    queue: [
      ['queue', 'Fila'],
      ['variables', 'Variáveis'],
      ['conditions', 'Condições'],
      ['state', 'Estado'],
      ['loops', 'Laços'],
    ],
    stack: [
      ['stack', 'Pilha'],
      ['variables', 'Variáveis'],
      ['conditions', 'Condições'],
      ['state', 'Estado'],
      ['loops', 'Laços'],
    ],
  };

  useEffect(() => {
    // init workspace once
    try {
      if (!blocklyDiv.current) return;

      // Configura o idioma
      Blockly.setLocale(PtBr.default ?? PtBr);

      workspaceRef.current = Blockly.inject(blocklyDiv.current, {
        toolbox: toolbox?.list || toolbox?.queue || toolbox?.stack || toolbox,

        media: '/blockly/media/',

        trashcan: true,
        collapse: true,

        grid: {
          spacing: 20,
          length: 3,
          colour: theme.border,
          snap: true,
        },

        zoom: {
          controls: true,
          wheel: true,
        },

        plugins: {
          connectionChecker: 'customConnectionChecker',
        },
      });

      workspaceRef.current.addChangeListener((event) => {
        try {
          const ws = workspaceRef.current;

          if (!ws) return;

          if (
            event.isUiEvent ||
            event.type === 'theme_change' ||
            event.type === 'viewport_change'
          ) {
            return;
          }

          // Geração do DSL
          try {
            const dslCode = javascriptGenerator.workspaceToCode(ws) || '';

            setLocalDSLCode(dslCode);
          } catch (err) {
            showError(normalizeError(err));
          }

          // Geração do código C
          try {
            const codeC = generateC(ws, propStructure) || '';

            setLocalCCode(codeC);
          } catch (err) {
            showError(normalizeError(err));
          }

          // Contagem dos blocos
          const count = ws.getAllBlocks(false).length;

          setBlockCount?.(count);
          setBlockCountLocal(count);
        } catch (err) {
          showError(normalizeError('Erro no change listener: ' + err));
        }
      });
    } catch (err) {
      showError(normalizeError(err));
      setBlockCount && setBlockCount(0);
    }

    return () => {
      try {
        workspaceRef.current?.dispose();
        workspaceRef.current = null;
      } catch (err) {
        showError(normalizeError(err));
      }
    };
    // only run once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // update theme
  useEffect(() => {
    try {
      if (!workspaceRef.current) return;
      const customTheme = Blockly.Theme.defineTheme('challenge-theme', {
        base: Blockly.Themes.Classic,
        blockStyles: {
          list_blocks: { colourPrimary: theme.blocks?.list || '#1f9' },
          stack_blocks: { colourPrimary: theme.blocks?.stack || '#9f1' },
          queue_blocks: { colourPrimary: theme.blocks?.queue || '#19f' },
          logic_blocks: { colourPrimary: theme.blocks?.logic || '#f19' },
        },
        componentStyles: {
          workspaceBackgroundColour: theme.workspace,
          toolboxBackgroundColour: theme.toolbox,
          toolboxForegroundColour: theme.text,
          flyoutBackgroundColour: theme.toolbox,
          flyoutForegroundColour: theme.text,
          scrollbarColour: theme.border,
          insertionMarkerColour: theme.primary,
          insertionMarkerOpacity: 0.3,
          cursorColour: theme.primary,
        },
      });
      workspaceRef.current.setTheme(customTheme);
    } catch (err) {
      showError(normalizeError(err));
    }
  }, [showError, theme]);

  // update toolbox when category changes
  useEffect(() => {
    try {
      if (!workspaceRef.current) return;

      // 🔴 OCULTAR TOOLBOX
      if (!toolboxVisible) {
        workspaceRef.current.updateToolbox({
          kind: 'flyoutToolbox',
          contents: [],
        });
        return;
      }

      // 🟢 MOSTRAR TOOLBOX
      const nextToolbox = getToolboxForCategory(toolbox, category);

      if (!nextToolbox || !nextToolbox.contents) return;

      workspaceRef.current.updateToolbox(nextToolbox);
    } catch (err) {
      showError(normalizeError(err));
    }
  }, [category, toolboxVisible, toolbox, showError]);

  // set initial category from structure
  useEffect(() => {
    setCategory(detectedStructure);
  }, [detectedStructure]);

  // LOAD generators by structure (dynamic imports like main editor)
  useEffect(() => {
    if (detectedStructure === 'list') {
      import('../../blockly/generators/my_language/listGenerator').catch(
        (err) => showError(normalizeError(err))
      );
    } else if (detectedStructure === 'queue') {
      import('../../blockly/generators/my_language/queueGenerator').catch(
        (err) => showError(normalizeError(err))
      );
    } else if (detectedStructure === 'stack') {
      import('../../blockly/generators/my_language/stackGenerator').catch(
        (err) => showError(normalizeError(err))
      );
    }
  }, [detectedStructure, showError]);

  async function handleRun() {
    if (isRunning || !workspaceRef.current) return;

    try {
      setIsRunning(true);

      const payload = extractCommandsFromWorkspace(workspaceRef.current);

      //console.log('Programa extraído:', JSON.stringify(payload, null, 2));

      await onRun?.(payload);
    } catch (err) {
      showError(normalizeError(err));
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <div
      className="flex h-full w-full rounded-xl"
      style={{
        background: theme.workspace,
        color: theme.text,
        fontSize: theme.typography.body.fontSize,
      }}
    >
      {/* SIDEBAR */}
      <div
        className="flex flex-col items-center"
        style={{
          width: '56px',
          gap: theme.spacing.sm,
          padding: theme.spacing.sm,
          background: theme.toolbox,
          borderRight: `1px solid ${theme.border}`,
        }}
      >
        {(categoriesByStructure[detectedStructure] || []).map(
          ([key, label]) => (
            <CategoryButton
              key={key}
              label={label}
              active={category === key}
              onClick={() => {
                if (view !== 'editor') return; //  trava
                setCategory(key);
              }}
              theme={theme}
            />
          )
        )}
      </div>

      {/* WORKSPACE + HEADER */}
      <div className="flex-1 flex flex-col">
        {/* HEADER */}
        <div
          className="flex justify-between items-center"
          style={{
            padding: theme.spacing.md,
            background: theme.header,
            borderBottom: `1px solid ${theme.border}`,
            color: theme.text,
          }}
        >
          <div className="flex items-center" style={{ gap: theme.spacing.md }}>
            <div
              style={{
                padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
                borderRadius: '999px',
                background: theme.primary,
                color: '#fff',
                ...theme.typography.h3,
              }}
            >
              Área de Programação
            </div>

            {/*  NOVO TOGGLE */}
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                onClick={() => {
                  setView('editor');
                  playSound('click');
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background: view === 'editor' ? theme.primary : theme.card,
                  color: view === 'editor' ? '#fff' : theme.text,
                  border: `1px solid ${theme.border}`,
                  cursor: 'pointer',
                }}
              >
                🧱 Editor
              </button>

              <button
                onClick={() => {
                  setView('code');
                  playSound('click');
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background: view === 'code' ? theme.primary : theme.card,
                  color: view === 'code' ? '#fff' : theme.text,
                  border: `1px solid ${theme.border}`,
                  cursor: 'pointer',
                }}
              >
                💻 Código
              </button>

              <button
                onClick={() => {
                  setView('simulation');
                  playSound('click');
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background:
                    view === 'simulation' ? theme.primary : theme.card,
                  color: view === 'simulation' ? '#fff' : theme.text,
                  border: `1px solid ${theme.border}`,
                  cursor: 'pointer',
                }}
              >
                ▶ Simulação
              </button>
            </div>
          </div>

          {view === 'editor' && (
            <div
              className="flex items-center"
              style={{ gap: theme.spacing.sm }}
            >
              <button
                disabled={isRunning}
                onClick={() => {
                  setToolboxVisible(!toolboxVisible);
                  playSound('click');
                }}
                style={{
                  padding: `${theme.spacing.sm} ${theme.spacing.md}`,
                  borderRadius: '8px',
                  background: theme.primary,
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {toolboxVisible ? '📂 Ocultar Blocos' : '📁 Mostrar Blocos'}
              </button>

              <button
                type="button"
                onClick={() => {
                  handleRun();
                  playSound('click');
                }}
                style={{
                  padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
                  borderRadius: '8px',
                  background: theme.primary,
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {isRunning ? 'Executando...' : '▶ Testar solução'}
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 relative">
          {view === 'editor' && (
            <div
              style={{
                position: 'absolute',
                top: theme.spacing.sm,
                right: theme.spacing.sm,
                padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                borderRadius: '8px',
                background: theme.card,
                color: theme.text,
                border: `1px solid ${theme.border}`,
                zIndex: 50,
                ...theme.typography.small,
              }}
            >
              🧩 {blockCountLocal} blocos
            </div>
          )}

          <div
            className={`absolute inset-0 ${view === 'editor' ? 'block' : 'hidden'}`}
          >
            <div ref={blocklyDiv} className="h-full w-full" />
          </div>
          <div
            className={`absolute inset-0 ${view === 'code' ? 'block' : 'hidden'}`}
          >
            <CodePanel cCode={localCCode} />
          </div>
          <div
            className={`absolute inset-0 ${view === 'simulation' ? 'block' : 'hidden'}`}
          >
            <SimulatorPanel dslCode={localDSLCode} />
          </div>
        </div>
      </div>
    </div>
  );
}
