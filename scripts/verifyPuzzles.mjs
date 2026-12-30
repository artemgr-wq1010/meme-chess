import assert from 'node:assert/strict';
import {
  COLORS,
  EFFECT_TYPES,
  EVENT_TYPES,
  PIECE_TYPES,
  PUZZLES,
  PUZZLE_DIFFICULTIES,
  applyMove,
  buildPuzzlePreview,
  buildPuzzleState,
  executeAbility,
  getAbilityById,
  getPieceAt,
  getPiecesInArea,
  hasEffect,
  squareToCoords,
} from '../src/engine/index.js';

const VALID_DIFFICULTIES = new Set(Object.values(PUZZLE_DIFFICULTIES));
const VALID_COLORS = new Set(Object.values(COLORS));
const VALID_TYPES = new Set(Object.values(PIECE_TYPES));
const EMOJI_REGEX = /\p{Extended_Pictographic}/u;

function assertNoEmoji(text, label) {
  if (typeof text === 'string') {
    assert.equal(
      EMOJI_REGEX.test(text),
      false,
      `Emoji found in ${label}: "${text}"`
    );
  }
}

function runReply(state, reply) {
  if (reply.abilityId) {
    const target = reply.target ? squareToCoords(reply.target) : null;
    return executeAbility(state, reply.abilityId, target);
  }
  return applyMove(state, squareToCoords(reply.from), squareToCoords(reply.to), {
    rng: () => 1,
  });
}

function verifyPuzzleSchemas() {
  assert.ok(Array.isArray(PUZZLES) && PUZZLES.length === 12, `Expected 12 puzzles, got ${PUZZLES?.length}`);

  const seenIds = new Set();
  const seenNumbers = new Set();

  for (let i = 0; i < PUZZLES.length; i += 1) {
    const puzzle = PUZZLES[i];
    assert.ok(puzzle.id && typeof puzzle.id === 'string', `Puzzle #${i} missing string id`);
    assert.equal(seenIds.has(puzzle.id), false, `Duplicate puzzle id: ${puzzle.id}`);
    seenIds.add(puzzle.id);

    assert.equal(puzzle.number, i + 1, `Expected sequential puzzle number ${i + 1}, got ${puzzle.number} (${puzzle.id})`);
    assert.equal(seenNumbers.has(puzzle.number), false, `Duplicate puzzle number: ${puzzle.number}`);
    seenNumbers.add(puzzle.number);

    assert.ok(
      VALID_DIFFICULTIES.has(puzzle.difficulty),
      `Invalid difficulty "${puzzle.difficulty}" in ${puzzle.id}`
    );
    assert.ok(puzzle.title && puzzle.goalText && puzzle.hint && puzzle.explanation, `Missing texts in ${puzzle.id}`);
    assertNoEmoji(puzzle.title, `${puzzle.id}.title`);
    assertNoEmoji(puzzle.tag, `${puzzle.id}.tag`);
    assertNoEmoji(puzzle.goalText, `${puzzle.id}.goalText`);
    assertNoEmoji(puzzle.hint, `${puzzle.id}.hint`);
    assertNoEmoji(puzzle.explanation, `${puzzle.id}.explanation`);

    // Verify all deck abilityIds exist in the ability registry
    for (const deckName of ['whiteDeck', 'blackDeck']) {
      const deck = puzzle[deckName] ?? [];
      assert.ok(Array.isArray(deck), `${deckName} must be an array in ${puzzle.id}`);
      for (const abilityId of deck) {
        assert.ok(
          getAbilityById(abilityId),
          `Unknown abilityId "${abilityId}" in ${puzzle.id}.${deckName}`
        );
      }
    }

    // Verify hintTarget references valid ability or square
    if (puzzle.hintTarget) {
      if (puzzle.hintTarget.type === 'ability') {
        assert.ok(
          getAbilityById(puzzle.hintTarget.abilityId),
          `Unknown hintTarget abilityId "${puzzle.hintTarget.abilityId}" in ${puzzle.id}`
        );
      } else if (puzzle.hintTarget.type === 'square') {
        assert.ok(
          squareToCoords(puzzle.hintTarget.square),
          `Invalid hintTarget square "${puzzle.hintTarget.square}" in ${puzzle.id}`
        );
      }
    }

    // Verify pieces: valid square, valid type/color, zero overlapping pieces
    const occupied = new Set();
    assert.ok(Array.isArray(puzzle.pieces) && puzzle.pieces.length > 0, `Puzzle ${puzzle.id} must have pieces`);
    for (const p of puzzle.pieces) {
      assert.ok(VALID_TYPES.has(p.type), `Invalid piece type "${p.type}" in ${puzzle.id}`);
      assert.ok(VALID_COLORS.has(p.color), `Invalid piece color "${p.color}" in ${puzzle.id}`);
      const coords = squareToCoords(p.square);
      assert.ok(coords, `Invalid square "${p.square}" in ${puzzle.id}`);
      const key = `${coords.row},${coords.col}`;
      assert.equal(occupied.has(key), false, `Two pieces overlap on square "${p.square}" in ${puzzle.id}`);
      occupied.add(key);
    }

    // Verify steps & winCondition exist
    assert.ok(Array.isArray(puzzle.steps) && puzzle.steps.length > 0, `Puzzle ${puzzle.id} must define steps`);
    assert.equal(typeof puzzle.winCondition, 'function', `Puzzle ${puzzle.id} missing winCondition()`);

    for (const step of puzzle.steps) {
      assert.equal(typeof step.accept, 'function', `Step in ${puzzle.id} missing accept()`);
      if (step.reply) {
        if (step.reply.abilityId) {
          assert.ok(
            getAbilityById(step.reply.abilityId),
            `Unknown reply abilityId "${step.reply.abilityId}" in ${puzzle.id}`
          );
          if (step.reply.target) {
            assert.ok(squareToCoords(step.reply.target), `Invalid reply target square in ${puzzle.id}`);
          }
        } else {
          assert.ok(squareToCoords(step.reply.from), `Invalid reply.from in ${puzzle.id}`);
          assert.ok(squareToCoords(step.reply.to), `Invalid reply.to in ${puzzle.id}`);
        }
      }
    }

    // Verify buildPuzzleState and buildPuzzlePreview succeed cleanly
    const initialState = buildPuzzleState(puzzle);
    assert.equal(puzzle.winCondition(initialState, null), false, `Puzzle ${puzzle.id} should not start already solved`);

    const preview = buildPuzzlePreview(puzzle);
    assert.equal(preview.cols, 8);
    assert.equal(preview.rows, 8);
    assert.equal(preview.pieces.length, puzzle.pieces.length);
  }
}

function verifyAllSolutions() {
  // 1. p01_berlin: Berlin Defense clears all 4 black queens in 1 move
  {
    const p01 = PUZZLES.find((p) => p.id === 'p01_berlin');
    const s1 = buildPuzzleState(p01);
    const s1After = executeAbility(s1, 'berlin_defense', null);
    assert.equal(p01.steps[0].accept({ type: 'ability', abilityId: 'berlin_defense' }, s1After, s1), true);
    assert.equal(p01.winCondition(s1After), true, 'p01_berlin must be solved after berlin_defense');
  }

  // 2. p02_fan: Giant Fan blows both queen d7 and rook e8 off the board in 1 move
  {
    const p02 = PUZZLES.find((p) => p.id === 'p02_fan');
    const s2 = buildPuzzleState(p02);
    const s2After = executeAbility(s2, 'giant_fan', null);
    assert.equal(p02.steps[0].accept({ type: 'ability', abilityId: 'giant_fan' }, s2After, s2), true);
    assert.equal(p02.winCondition(s2After), true, 'p02_fan must be solved after giant_fan');
  }

  // 3. p03_interrogation: trap on e8, Interrogation on f6 -> Black replies d6-d5 -> Queen or King captures revealed Black King
  {
    const p03 = PUZZLES.find((p) => p.id === 'p03_interrogation');
    const s3 = buildPuzzleState(p03);

    const p03Preview = buildPuzzlePreview(p03);
    for (const piece of p03Preview.pieces) {
      if (piece.color === COLORS.BLACK) {
        assert.notEqual(piece.effect, 'secretKing', 'p03 preview must NOT leak realKing');
        assert.notEqual(piece.effect, 'decoy', 'p03 preview must NOT leak decoyKing');
      }
    }

    const trapFrom = squareToCoords('e2');
    const trapTo = squareToCoords('e8');
    const trapAction = { type: 'move', from: trapFrom, to: trapTo };
    const s3Trap = applyMove(s3, trapFrom, trapTo, { rng: () => 1 });
    assert.equal(p03.steps[0].accept(trapAction, s3Trap, s3), false);
    assert.ok(p03.steps[0].trapFeedback(trapAction)?.includes('двойник'), 'Must return decoy trapFeedback');
    assert.equal(p03.winCondition(s3Trap), false);

    const f6 = squareToCoords('f6');
    const s3Step1 = executeAbility(s3, 'interrogation', f6);
    assert.equal(p03.steps[0].accept({ type: 'ability', abilityId: 'interrogation', target: f6 }, s3Step1, s3), true);
    assert.equal(p03.winCondition(s3Step1), false, 'Not solved yet after step 1');

    const s3AfterReply = runReply(s3Step1, p03.steps[0].reply);
    assert.notEqual(s3AfterReply, s3Step1, 'Black reply d6-d5 must be legal');

    const revealedKing = getPiecesInArea(
      s3AfterReply.board,
      null,
      (p) => p.color === COLORS.BLACK && p.type === PIECE_TYPES.KING
    )[0];
    assert.ok(revealedKing, 'Revealed black king must be on the board');

    const s3WinByQueen = applyMove(s3AfterReply, squareToCoords('e2'), {
      row: revealedKing.row,
      col: revealedKing.col,
    }, { rng: () => 1 });
    assert.equal(p03.winCondition(s3WinByQueen), true, 'Queen capture must solve p03');

    const s3WinByKing = applyMove(s3AfterReply, squareToCoords('e1'), {
      row: revealedKing.row,
      col: revealedKing.col,
    }, { rng: () => 1 });
    assert.equal(p03.winCondition(s3WinByKing), true, 'King capture must solve p03');
  }

  // 4. p04_wall_trap: great_wall -> Black Queen e6-e4 crashes into wall and self-destructs -> solved on reply
  {
    const p04 = PUZZLES.find((p) => p.id === 'p04_wall_trap');
    const s4 = buildPuzzleState(p04);
    const s4Step1 = executeAbility(s4, 'great_wall', null);
    assert.equal(p04.steps[0].accept({ type: 'ability', abilityId: 'great_wall' }, s4Step1, s4), true);
    assert.equal(p04.winCondition(s4Step1), false, 'p04 should wait for black queen reply');

    const s4AfterReply = runReply(s4Step1, p04.steps[0].reply);
    assert.notEqual(s4AfterReply, s4Step1, 'Black queen e6-e4 attack on wall must execute');
    assert.equal(s4AfterReply.lastEvent?.type, EVENT_TYPES.WALL_SELF_DESTRUCT, 'Black queen must self-destruct on wall');
    assert.equal(p04.winCondition(s4AfterReply, { type: 'reply', reply: p04.steps[0].reply }), true, 'p04 must solve after wall self-destruct reply');
  }

  // 5. p05_napoleon: napoleon_debut on turn 1 solves immediately
  {
    const p05 = PUZZLES.find((p) => p.id === 'p05_napoleon');
    const s5 = buildPuzzleState(p05);
    const action = { type: 'ability', abilityId: 'napoleon_debut' };
    const s5After = executeAbility(s5, 'napoleon_debut', null);
    assert.notEqual(s5After, s5);
    assert.equal(p05.steps[0].accept(action, s5After, s5), true);
    assert.equal(p05.winCondition(s5After, action), true, 'p05_napoleon must solve with action');
    assert.equal(p05.winCondition(s5After, null), true, 'p05_napoleon must also solve via abilityUsage');
  }

  // 6. p06_gagarin: gagarin_cannon deterministically lands on f7 -> reply a7-a6 -> Nf7xd8
  {
    const p06 = PUZZLES.find((p) => p.id === 'p06_gagarin');
    for (const rngVal of [0.0, 0.5, 0.99]) {
      const s6 = buildPuzzleState(p06);
      const s6Step1 = executeAbility(s6, 'gagarin_cannon', null, { rng: () => rngVal });
      assert.equal(p06.steps[0].accept({ type: 'ability', abilityId: 'gagarin_cannon' }, s6Step1, s6), true);
      const f7 = squareToCoords('f7');
      const landedKnight = getPieceAt(s6Step1.board, f7.row, f7.col);
      assert.ok(landedKnight && landedKnight.type === PIECE_TYPES.KNIGHT && landedKnight.color === COLORS.WHITE, 'Knight must land on f7');

      const s6AfterReply = runReply(s6Step1, p06.steps[0].reply);
      assert.notEqual(s6AfterReply, s6Step1, 'Black reply a7-a6 must be legal');

      const d8 = squareToCoords('d8');
      const step2Action = { type: 'move', from: f7, to: d8 };
      const s6Step2 = applyMove(s6AfterReply, f7, d8, { rng: () => 1 });
      assert.notEqual(s6Step2, s6AfterReply, 'Nf7xd8 must be legal');
      assert.equal(p06.steps[1].accept(step2Action, s6Step2, s6AfterReply), true);
      assert.equal(p06.winCondition(s6Step2), true, 'p06_gagarin must solve after Nf7xd8');
    }
  }

  // 7. p07_prison: captivity on d4 -> a7-a6 -> Ra1-d1 -> a6-a5 -> Rd1xd4
  {
    const p07 = PUZZLES.find((p) => p.id === 'p07_prison');
    const s7 = buildPuzzleState(p07);
    const s7Step1 = executeAbility(s7, 'captivity', null);
    assert.equal(p07.steps[0].accept({ type: 'ability', abilityId: 'captivity' }, s7Step1, s7), true);
    const d4 = squareToCoords('d4');
    assert.equal(hasEffect(getPieceAt(s7Step1.board, d4.row, d4.col), EFFECT_TYPES.TRAPPED), true, 'Black queen on d4 must be trapped');

    const s7Reply1 = runReply(s7Step1, p07.steps[0].reply);
    assert.notEqual(s7Reply1, s7Step1);

    const a1 = squareToCoords('a1');
    const d1 = squareToCoords('d1');
    const s7Step2 = applyMove(s7Reply1, a1, d1, { rng: () => 1 });
    assert.notEqual(s7Step2, s7Reply1);
    assert.equal(p07.steps[1].accept({ type: 'move', from: a1, to: d1 }, s7Step2, s7Reply1), true);

    const s7Reply2 = runReply(s7Step2, p07.steps[1].reply);
    assert.notEqual(s7Reply2, s7Step2);

    const s7Step3 = applyMove(s7Reply2, d1, d4, { rng: () => 1 });
    assert.notEqual(s7Step3, s7Reply2);
    assert.equal(p07.steps[2].accept({ type: 'move', from: d1, to: d4 }, s7Step3, s7Reply2), true);
    assert.equal(p07.winCondition(s7Step3), true, 'p07_prison must solve after Rd1xd4');
  }

  // 8. p08_horde: genghis_horde -> a7-a6 -> Nd6xe8 OR Nf6xe8
  {
    const p08 = PUZZLES.find((p) => p.id === 'p08_horde');
    const s8 = buildPuzzleState(p08);
    const s8Step1 = executeAbility(s8, 'genghis_horde', null);
    assert.equal(p08.steps[0].accept({ type: 'ability', abilityId: 'genghis_horde' }, s8Step1, s8), true);
    for (const sq of ['c6', 'd6', 'f6']) {
      const c = squareToCoords(sq);
      assert.equal(getPieceAt(s8Step1.board, c.row, c.col)?.type, PIECE_TYPES.KNIGHT, `${sq} must become knight`);
    }

    const s8AfterReply = runReply(s8Step1, p08.steps[0].reply);
    assert.notEqual(s8AfterReply, s8Step1);

    const e8 = squareToCoords('e8');
    for (const fromSq of ['d6', 'f6']) {
      const from = squareToCoords(fromSq);
      const s8Win = applyMove(s8AfterReply, from, e8, { rng: () => 1 });
      assert.notEqual(s8Win, s8AfterReply, `N${fromSq}xe8 must be legal`);
      assert.equal(p08.steps[1].accept({ type: 'move', from, to: e8 }, s8Win, s8AfterReply), true);
      assert.equal(p08.winCondition(s8Win), true, `N${fromSq}xe8 must solve p08_horde`);
    }
  }

  // 9. p09_snake_collapse: d2-d3 closes 4th orthogonal neighbor of snake_head_p09 -> snakeTrapped returns 3 pieces to White
  {
    const p09 = PUZZLES.find((p) => p.id === 'p09_snake_collapse');
    const s9 = buildPuzzleState(p09);
    const d4 = squareToCoords('d4');
    assert.equal(getPieceAt(s9.board, d4.row, d4.col)?.id, 'snake_head_p09', 'Fixed snake_head_p09 id must be preserved');

    const p09Preview = buildPuzzlePreview(p09);
    assert.ok(p09Preview.pieces.some((p) => p.effect === 'snakeHead'), 'p09 preview should mark snakeHead');
    assert.equal(p09Preview.pieces.filter((p) => p.effect === 'snakeConverted').length, 3, 'p09 preview should mark 3 snakeConverted pieces');

    const d2 = squareToCoords('d2');
    const d3 = squareToCoords('d3');
    const s9After = applyMove(s9, d2, d3, { rng: () => 1 });
    assert.notEqual(s9After, s9);
    assert.equal(p09.steps[0].accept({ type: 'move', from: d2, to: d3 }, s9After, s9), true);
    assert.equal(s9After.lastEvent?.type, EVENT_TYPES.SNAKE_TRAPPED, 'Must trigger snakeTrapped collapse');
    assert.equal(hasEffect(getPieceAt(s9After.board, d4.row, d4.col), EFFECT_TYPES.SNAKE_HEAD), false, 'snakeHead must be removed');
    for (const sq of ['c4', 'e4', 'd5']) {
      const c = squareToCoords(sq);
      assert.equal(getPieceAt(s9After.board, c.row, c.col)?.color, COLORS.WHITE, `${sq} must return to White`);
    }
    assert.equal(p09.winCondition(s9After), true, 'p09_snake_collapse must solve with >= 5 white pieces');
  }

  // 10. p10_decoy_trap: preview hides enemy realKing/decoyKing, trap on e2-e5, win on g1-g7
  {
    const p10 = PUZZLES.find((p) => p.id === 'p10_decoy_trap');
    const s10 = buildPuzzleState(p10);

    const p10Preview = buildPuzzlePreview(p10);
    for (const piece of p10Preview.pieces) {
      if (piece.color === COLORS.BLACK) {
        assert.notEqual(piece.effect, 'secretKing', 'p10 preview must NOT leak realKing');
        assert.notEqual(piece.effect, 'decoy', 'p10 preview must NOT leak decoyKing');
      }
    }
    assert.equal(p10Preview.pieces.filter((p) => p.effect === 'cleared').length, 2, 'p10 preview should show 2 cleared pawns');

    const e2 = squareToCoords('e2');
    const e5 = squareToCoords('e5');
    const trapAction = { type: 'move', from: e2, to: e5 };
    const s10Trap = applyMove(s10, e2, e5, { rng: () => 1 });
    assert.equal(p10.steps[0].accept(trapAction, s10Trap, s10), false);
    assert.equal(
      p10.steps[0].trapFeedback(trapAction),
      'Это приманка! Две пешки уже проверены, посмотри на третью.'
    );
    assert.equal(p10.winCondition(s10Trap), false, 'Capturing decoy e5 must NOT solve p10');

    const g1 = squareToCoords('g1');
    const g7 = squareToCoords('g7');
    const s10Win = applyMove(s10, g1, g7, { rng: () => 1 });
    assert.notEqual(s10Win, s10);
    assert.equal(p10.steps[0].accept({ type: 'move', from: g1, to: g7 }, s10Win, s10), true);
    assert.equal(p10.winCondition(s10Win), true, 'Rg1xg7 must solve p10_decoy_trap');
  }

  // 11. p11_coup: coup converts d2 & f2 -> a7-a6 -> Qd2xd8
  {
    const p11 = PUZZLES.find((p) => p.id === 'p11_coup');
    const s11 = buildPuzzleState(p11);
    const s11Step1 = executeAbility(s11, 'coup', null);
    assert.equal(p11.steps[0].accept({ type: 'ability', abilityId: 'coup' }, s11Step1, s11), true);
    const d2 = squareToCoords('d2');
    const f2 = squareToCoords('f2');
    assert.equal(getPieceAt(s11Step1.board, d2.row, d2.col)?.color, COLORS.WHITE, 'd2 queen must convert to White');
    assert.equal(getPieceAt(s11Step1.board, f2.row, f2.col)?.color, COLORS.WHITE, 'f2 rook must convert to White');

    const s11AfterReply = runReply(s11Step1, p11.steps[0].reply);
    assert.notEqual(s11AfterReply, s11Step1);

    const d8 = squareToCoords('d8');
    const s11Win = applyMove(s11AfterReply, d2, d8, { rng: () => 1 });
    assert.notEqual(s11Win, s11AfterReply);
    assert.equal(p11.steps[1].accept({ type: 'move', from: d2, to: d8 }, s11Win, s11AfterReply), true);
    assert.equal(p11.winCondition(s11Win), true, 'Qd2xd8 must solve p11_coup');
  }

  // 12. p12_queen_line: queen_formation promotes h1 knight -> b7-b6 -> Qh1xh8
  {
    const p12 = PUZZLES.find((p) => p.id === 'p12_queen_line');
    const s12 = buildPuzzleState(p12);
    const s12Step1 = executeAbility(s12, 'queen_formation', null);
    assert.equal(p12.steps[0].accept({ type: 'ability', abilityId: 'queen_formation' }, s12Step1, s12), true);
    const h1 = squareToCoords('h1');
    assert.equal(getPieceAt(s12Step1.board, h1.row, h1.col)?.type, PIECE_TYPES.QUEEN, 'h1 knight must become queen');

    const s12AfterReply = runReply(s12Step1, p12.steps[0].reply);
    assert.notEqual(s12AfterReply, s12Step1);

    const h8 = squareToCoords('h8');
    const s12Win = applyMove(s12AfterReply, h1, h8, { rng: () => 1 });
    assert.notEqual(s12Win, s12AfterReply);
    assert.equal(p12.steps[1].accept({ type: 'move', from: h1, to: h8 }, s12Win, s12AfterReply), true);
    assert.equal(p12.winCondition(s12Win), true, 'Qh1xh8 must solve p12_queen_line');
  }
}

verifyPuzzleSchemas();
verifyAllSolutions();
console.log(`ALL ${PUZZLES.length} PUZZLES VERIFIED (schema, zero-emoji, coordinates, decks, previews, solutions, replies, traps)`);
