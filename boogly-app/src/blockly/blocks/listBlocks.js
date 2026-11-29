import * as Blockly from "blockly/core";
import "blockly/blocks";
import { normalizeIdentifier }from "../../utils/normalizeIdentifier";
import { hasDuplicateName } from "../../utils/normalizeNames";
import { CustomConnectionChecker } from "../../utils/customConnectionChecker";


/* =====================================================
   🔹 UTIL: verificar nomes duplicados de listas
===================================================== */


function blockSameName(block) {
  if (!block.workspace) return;

  const name = block.getFieldValue("NAME");
  const allBlocks = block.workspace.getAllBlocks();

  const sameName = allBlocks.filter(b =>
    (b.type === "list_container" || b.type === "list_fixed") &&
    b.id !== block.id &&
    b.getFieldValue("NAME") === name
  );

  if (sameName.length > 0) {
    block.setWarningText("Já existe uma lista com esse nome!");
    block.setColour(0);
  } else {
    block.setWarningText(null);
    block.setColour(230);
  }
}

/* =====================================================
   🔹 UTIL: obter listas disponíveis
===================================================== */
function getLists(workspace) {
  if (!workspace) return [["-", "-"]];

  const blocks = workspace.getAllBlocks();

  const lists = blocks
    .filter(b => b.type === "list_container" || b.type === "list_fixed")
    .map(b => b.getFieldValue("NAME"))
    .filter(name => name && name.trim() !== "");

  if (lists.length === 0) return [["-", "-"]];

  return lists.map(name => [name, name]);
}

Blockly.Blocks['list_run_program'] = {
  init: function () {
    this.appendDummyInput()
      .appendField("🚩 Quando EXECUTAR for clicado");

    this.appendStatementInput("DO")
      .setCheck(null);

    this.setColour(490);

    //  IMPORTANTE
    this.setPreviousStatement(false); // não conecta acima
    this.setNextStatement(false);     // não conecta abaixo

    this.setDeletable(true);
    this.setMovable(true);

    this.setTooltip("Bloco inicial do programa");
  }
};

Blockly.Blocks['list_container'] = {
  init: function () {

    this.appendDummyInput()
      .appendField("criar lista")
      .appendField(
        new Blockly.FieldTextInput(
          "minha_lista",
          (text) =>
            normalizeIdentifier(
              text,
              "variavel"
            )
        ),
        "NAME"
      );

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(130);
  },

  onchange: function () {
    blockSameName(this);

    const name = this.getFieldValue("NAME");

    if (hasDuplicateName(this.workspace, name, this.id)) {
      this.setWarningText(
        `Já existe uma variável/estrutura com o nome "${name}".`
      );
      return;
    }

    this.setWarningText(null);
  }
};

Blockly.Blocks["list_fixed"] = {
  init: function () {

    this.appendDummyInput()
      .appendField("criar lista")
      .appendField(
        new Blockly.FieldTextInput(
          "minha_lista_fixa",
          (text) =>
            normalizeIdentifier(
              text,
              "variavel"
            )
        ),
        "NAME"
      )
      .appendField("tamanho");

    this.appendValueInput("SIZE")
      .setCheck("Value");

    this.setPreviousStatement(true);
    this.setNextStatement(true);

    this.setInputsInline(true);

    this.setColour(130);
  },

  onchange: function () {
    blockSameName(this);

    const name = this.getFieldValue("NAME");

    if (hasDuplicateName(this.workspace, name, this.id)) {
      this.setWarningText(
        `Já existe uma variável/estrutura com o nome "${name}".`
      );
      return;
    }

    this.setWarningText(null);
  }
};
/* =====================================================
   🔹 BLOCO: INSERIR
===================================================== */
Blockly.Blocks["list_insert"] = {
  init: function () {
    this.appendValueInput("VALUE")
      .setCheck(["Value", "Variable"])
      .appendField("inserir");

    this.appendDummyInput()
      .appendField("em")
      .appendField(
        new Blockly.FieldDropdown(() => getLists(this.workspace)),
        "LIST"
      );

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setInputsInline(true);
    this.setColour(100, 100, 100);
  }
};

/* =====================================================
   🔹 BLOCO: REMOVER (último)
===================================================== */
Blockly.Blocks['list_remove_last'] = {
  init: function () {
    this.appendDummyInput()
      .appendField("remover último de")
      .appendField(new Blockly.FieldDropdown(() => getLists(this.workspace)), "LIST");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(0);
  }
};

Blockly.Blocks['list_remove_first'] = {
  init: function () {
    this.appendDummyInput()
      .appendField("remover primeiro de")
      .appendField(new Blockly.FieldDropdown(() => getLists(this.workspace)), "LIST");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(0);
  }
};

/* =====================================================
   🔹 BLOCO: REMOVER ITEM (valor)
===================================================== */
Blockly.Blocks["list_remove_item"] = {
  init: function () {
    this.appendValueInput("VALUE")
      .setCheck(["Value", "Variable"])
      .appendField("remover item");

    this.appendDummyInput()
      .appendField("de")
      .appendField(
        new Blockly.FieldDropdown(() => getLists(this.workspace)),
        "LIST"
      );

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setInputsInline(true);
    this.setColour(0);
  }
};

/* =====================================================
   🔹 BLOCO: REMOVER POR ÍNDICE
===================================================== */
Blockly.Blocks["list_remove_index"] = {
  init: function () {
    this.appendValueInput("INDEX")
      .setCheck("Value")
      .appendField("remover posição");

    this.appendDummyInput()
      .appendField("de")
      .appendField(
        new Blockly.FieldDropdown(() => getLists(this.workspace)),
        "LIST"
      );

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setInputsInline(true);
    this.setColour(0);
  }
};

/* =====================================================
   🔹 BLOCO: TAMANHO
===================================================== */
Blockly.Blocks['list_size'] = {
  init: function () {
    this.appendDummyInput()
      .appendField("tamanho de")
      .appendField(new Blockly.FieldDropdown(() => getLists(this.workspace)), "LIST");
    this.setOutput(true, "Number"); //  AGORA É VALOR
    this.setColour(60);
  }
};

/* =====================================================
   🔹 BLOCO: VERIFICAR SE VAZIA
===================================================== */
Blockly.Blocks['list_is_empty'] = {
  init: function () {
    this.appendDummyInput()
      .appendField("lista")
      .appendField(new Blockly.FieldDropdown(() => getLists(this.workspace)), "LIST")
      .appendField("está vazia");

    this.setOutput(true, "Boolean");
    
    this.setColour(60);
  }
};

Blockly.Blocks["list_item_position"] = {
  init: function () {
    this.appendValueInput("VALUE")
      .setCheck("Value")
      .appendField("exibir item da posição");

    this.appendDummyInput()
      .appendField("de")
      .appendField(
        new Blockly.FieldDropdown(() => getLists(this.workspace)),
        "LIST"
      );

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setInputsInline(true);
    this.setColour(200);
  }
};

Blockly.Blocks["list_sublist"] = {
  init: function () {
    this.appendValueInput("FIRST_VALUE")
      .setCheck("Value")
      .appendField("sublista de");

    this.appendValueInput("SECOND_VALUE")
      .setCheck("Value")
      .appendField("até");

    this.appendDummyInput()
      .appendField("de")
      .appendField(
        new Blockly.FieldDropdown(() => getLists(this.workspace)),
        "LIST"
      );

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setInputsInline(true);
    this.setColour(200);
  }
};

Blockly.Blocks["list_index"] = {
  init: function () {
    this.appendValueInput("VALUE")
      .setCheck("Value")
      .appendField("exibir posição do item");

    this.appendDummyInput()
      .appendField("de")
      .appendField(
        new Blockly.FieldDropdown(() => getLists(this.workspace)),
        "LIST"
      );

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setInputsInline(true);
    this.setColour(200);
  }
};

Blockly.Blocks['list_sort_ascending'] = {
  init: function () {
    this.appendDummyInput()
      .appendField("ordenar ")
      .appendField(new Blockly.FieldDropdown(() => getLists(this.workspace)), "LIST")
      .appendField(" (crescente)");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(490);
  }
};

Blockly.Blocks['list_sort_descending'] = {
  init: function () {
    this.appendDummyInput()
      .appendField("ordenar ")
      .appendField(new Blockly.FieldDropdown(() => getLists(this.workspace)), "LIST")
      .appendField(" (decrescente)");

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(490);
  }
};

Blockly.Blocks['list_invert'] = {
  init: function () {
    this.appendDummyInput()
      .appendField("inverter ")
      .appendField(new Blockly.FieldDropdown(() => getLists(this.workspace)), "LIST")

    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(490);
  }
};

Blockly.Blocks["list_for_each"] = {
  init: function () {

    //  variável do loop
    this.appendValueInput("VARIABLE")
      .setCheck("Variable")
      .appendField("para cada");

    //  lista
    this.appendDummyInput()
      .appendField("em")
      .appendField(
        new Blockly.FieldDropdown(
          () => getLists(this.workspace)
        ),
        "LIST"
      );

    //  corpo
    this.appendStatementInput("DO")
      .setCheck("ListStatement")
      .appendField("faça");

    this.setInputsInline(true);

    this.setPreviousStatement(true, "ListStatement");
    this.setNextStatement(true);

    this.setColour(30);

    this.setOnChange(function () {
      const variableBlock = this.getInputTargetBlock("VARIABLE");
      const name = variableBlock?.getFieldValue("VAR");

      if (!name) {
        this.setWarningText("Conecte uma variável no laço.");
        return;
      }

      if (hasDuplicateName(this.workspace, name, this.id)) {
        this.setWarningText(
          `Já existe uma variável/estrutura com o nome "${name}".`
        );
        return;
      }

      this.setWarningText(null);
    });
  }
};

// // listBlocks.js

Blockly.Blocks["list_get"] = {
  init: function () {
    this.appendValueInput("INDEX")
      .setCheck(["Value", "Variable"])
      .appendField("pegar posição");

    this.appendDummyInput()
      .appendField("de")
      .appendField(
        new Blockly.FieldDropdown(() => getLists(this.workspace)),
        "LIST"
      );
    this.setOutput(true, "Value");

    this.setInputsInline(true);
    this.setColour(200);
  }
};

Blockly.registry.register(
  Blockly.registry.Type.CONNECTION_CHECKER,
  "customConnectionChecker",
  CustomConnectionChecker,
  true
);