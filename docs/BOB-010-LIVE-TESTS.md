# BOB-010 — AI Dungeon Script Test Plan

Use a disposable copy of the Scenario. Back up all four script sections and the three prompt components before replacing them. Install the updated `AI-INSTRUCTIONS.md`, `PLOT-ESSENTIALS.md` and `AUTHORS-NOTE.md` in the matching Scenario fields.

## 1. Input hook — capture a natural-language inscription

Select Input → Script Test. Supply:

```json
{
  "text": "I open the Book and write: A person named Mira appears beside me. She has silver hair, a calm personality, exceptional surgical skill and the power to heal any injury.",
  "history": [],
  "storyCards": [],
  "info": { "actionCount": 1, "characters": [], "useCacheEfficient": false },
  "state": { "memory": { "context": "Test", "authorsNote": "Test", "frontMemory": "" }, "placeholders": [] }
}
```

Expected: `state.rpg.schemaVersion` is `2`; `state.rpg.runtime.pendingInscription` contains the player instruction and action count; the returned player text is unchanged. All person/object/reality tables exist.

Also test an ordinary action such as `I ask Mira how she is feeling.` Expected: no pending inscription remains.

## 2. Context hook — verify the event contract

Select Context → Script Test. Supply:

```json
{
  "text": "Recent Story:\n> I open the Book and write: Mira appears beside me.",
  "history": [{ "type": "say", "text": "I open the Book and write: Mira appears beside me." }],
  "storyCards": [],
  "info": { "actionCount": 1, "characters": [], "useCacheEfficient": true, "contextTokens": 1200, "maxChars": 12000 },
  "state": {
    "rpg": {
      "schemaVersion": 2,
      "player": {},
      "world": { "objects": {}, "counters": {} },
      "entities": { "people": {}, "counters": {} },
      "inventory": {},
      "quests": {},
      "reality": { "records": {}, "inscriptions": {}, "counters": {} },
      "runtime": {
        "pendingInscription": {
          "actionText": "I open the Book and write: Mira appears beside me.",
          "actionCount": 1,
          "awaitingClarification": false,
          "clarificationAnswer": ""
        }
      }
    },
    "memory": { "context": "Test", "authorsNote": "Test", "frontMemory": "" },
    "placeholders": []
  }
}
```

Expected: the original context remains at the beginning. The appended
handoff instructs the model to return one compact JSON object identifying
the operation, entity kind and name. The complete original instruction
remains present, including quoted and multiline material. Optional world
records are appended after the handoff. No original context is removed or
reordered. If `info.maxChars` leaves insufficient space for the handoff, it
is omitted rather than overflowing; the Output hook safely refuses to apply
a missing event.

## 3. Output hook — verify same-turn manifestation and sanitization

### Legacy delimiter-based event

Select Output → Script Test. Supply this text:

```text
The ink glows. A silver-haired woman steps into the room and meets your eyes.
[[BOB_EVENT_V1]]
{"version":1,"operation":"create","kind":"person","name":"Mira","summary":"A silver-haired surgeon appears beside the player.","location":"beside the player","profile":{"appearance":{"hair":"silver"},"personality":"calm and compassionate","skills":["surgery"],"powers":["healing any injury"],"inventedAbility":{"name":"Thread Sight","effect":"Sees causal links."}}}
[[/BOB_EVENT_V1]]
```

Use the V2 state from Test 2, including the pending inscription, and provide `info.actionCount: 1`, an empty `storyCards` array, and the Story Card functions in the editor's normal Script Test environment.

Expected: the visible output retains the narrative but contains no `BOB_EVENT_V1` delimiters or JSON. `state.rpg.entities.people` contains `ent-000001`, with the full arbitrary profile. `state.rpg.reality.inscriptions` contains `ins-000001`. A Story Card is added when Story Card functions are available. The pending inscription is cleared.

Repeat with `kind: "object"` and `properties`/`functions`. Expected ID: `obj-000001`; no person profile is created.

### Compact bare-JSON creation

With the pending person inscription from Test 2, submit this Output text:

```json
{"version":1,"operation":"create","kind":"person","name":"Mira"}
```

Use the same action count, an empty `storyCards` array, and the Story Card
functions from the editor's normal Script Test environment.

Expected:

- One person record is created.
- `sourceInstruction` contains the complete player instruction.
- `profile` defaults to an empty object.
- One Story Card is created containing the original specification.
- The visible response contains manifestation narration but no JSON.

## 4. Output failure, Retry recovery and clarification

### Missing or malformed event

With a pending inscription, test a response that claims a manifestation but contains no event block.

Expected:
- The visible response is replaced with the safe no-change message.
- No person, object, reality record or inscription ledger entry is created.
- `state.rpg.runtime.pendingInscription` remains present.
- `failedAttempts` increments.
- `lastFailureReason` records the failure.

Repeat with malformed JSON. The pending inscription must still remain.

### Retry recovery

Without submitting a new player action, press Retry.

Expected:
- Input does not run.
- Context runs again.
- The Context output contains the original structured inscription handoff.
- If previous generations failed, the protocol includes retry-recovery guidance.
- A valid event applies successfully.
- The person/object record and Story Card are created exactly once.
- The pending inscription is cleared only after successful application.
- The original player action count is used for the entity and inscription timestamps.

### New player action after failure

After a failed inscription, submit a different ordinary player action.

Expected: Input clears the abandoned pending inscription. The next generation must not receive the previous inscription handoff.

### Clarification

Test an event with `operation: "clarify"`.

Expected: the question remains visible and pending state is retained. Submit the clarification as the next player action; Context should include the original instruction and the clarification answer.

## 5. Disposable live Adventure — actual model behaviour

After all Script Tests pass, start a new Adventure from the test Scenario and run these interactions:

1. Write a named person with a detailed but nonstandard ability into the Book. Confirm the person visibly materialises in that same response.
2. Speak to the person in a normal Say action. Confirm the narrator uses the stored personality and profile.
3. Create a non-living object. Inspect and interact with it; confirm it has properties/functions but no dialogue or autonomous personality.
4. Write an update to the person's ability and an object's property. Confirm the script records both changes.
5. Remove one creation. Confirm the record is marked removed and the Story Card is removed.
6. Continue for several turns, then mention the creations again. Confirm they persist and their details do not drift.
7. Submit a Book inscription and deliberately inspect a generation that fails to emit an event.
8. Confirm that Output returns a safe no-change message and retains the pending inscription.
9. Press Retry without submitting another player action.
10. Confirm that Context appends the same original instruction and retry-recovery guidance.
11. Confirm that a valid retry creates exactly one record and one Story Card.
12. Continue with ordinary interaction and confirm that the pending inscription is cleared.

Keep Console Log and Inspect open during this test. A response that claims success without a valid internal event must not be treated as a passed test: the script should replace it with the safe no-change message.

## Important compatibility note

The Context hook is append-only and begins with `// @cache-compatible`, as required for Optimized Context. The official guide says all Context scripts on an Adventure need this declaration for their additions to be used with Optimized Context. Verify actual context in the Context Viewer for the model/account being tested.
