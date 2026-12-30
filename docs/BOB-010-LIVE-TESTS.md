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

Expected: the original context remains at the beginning; the appended text contains the Book handoff, exact event delimiters and instructions to use an open-ended person profile. No original context is removed or reordered. If `info.maxChars` leaves insufficient space for the handoff, it is omitted rather than overflowing; the Output hook will then safely refuse to apply a missing event.

## 3. Output hook — verify same-turn manifestation and sanitization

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

## 4. Output failure and clarification

With a pending inscription, test a response that claims `Mira appears` but contains no event block. Expected: the visible response is replaced with the safe no-change message, no person is created, and pending state is cleared.

Then test an event with `operation: "clarify"`. Expected: the question remains visible and pending state is retained. Submit the clarification as the next Input action; Context should include the original instruction and the clarification answer.

## 5. Disposable live Adventure — actual model behaviour

After all Script Tests pass, start a new Adventure from the test Scenario and run these interactions:

1. Write a named person with a detailed but nonstandard ability into the Book. Confirm the person visibly materialises in that same response.
2. Speak to the person in a normal Say action. Confirm the narrator uses the stored personality and profile.
3. Create a non-living object. Inspect and interact with it; confirm it has properties/functions but no dialogue or autonomous personality.
4. Write an update to the person's ability and an object's property. Confirm the script records both changes.
5. Remove one creation. Confirm the record is marked removed and the Story Card is removed.
6. Continue for several turns, then mention the creations again. Confirm they persist and their details do not drift.

Keep Console Log and Inspect open during this test. A response that claims success without a valid internal event must not be treated as a passed test: the script should replace it with the safe no-change message.

## Important compatibility note

The Context hook is append-only and begins with `// @cache-compatible`, as required for Optimized Context. The official guide says all Context scripts on an Adventure need this declaration for their additions to be used with Optimized Context. Verify actual context in the Context Viewer for the model/account being tested.
