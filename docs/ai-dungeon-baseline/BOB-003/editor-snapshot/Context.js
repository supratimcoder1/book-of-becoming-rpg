// Checkout the Guidebook examples to get an idea of other ways you can use scripting
// https://help.aidungeon.com/scripting

// @cache-compatible
// Cache-efficient models accept only text appended after the existing context.
// Appended text is limited to the model's remaining context space.

// Every script needs a modifier function
const modifier = (text) => {
  // What can you do with a script?

  // You can use log or console.log
  // log('Hello World')
  // console.log('Hello World')

  // You can read the current text
  // This is the text that would otherwise be sent to the AI model
  // log(text)

  // You can read the current history
  // log(history)

  // You can use state to store information between turns
  // log(state)
  // state.example = 'Hello World!'

  // You can update the memory
  // state.memory.context = 'Hello Memory!'

  // You can update the authors note
  // state.memory.authorsNote = 'Hello Authors Note!'

  // You can display messages to the player
  // state.message = 'Hello Player!'

  // You can read placeholder answers: state.placeholders is an array of { question, answer }
  // Pronoun placeholders (character.pronoun.*) are available if ${character.gender} was used

  // You can read the current story cards
  // log(storyCards)
  // Set storyCards[index].isPinned to true or false to pin or unpin it (host limits apply)

  // You can add a story card
  // addStoryCard('exampleKey', 'exampleEntry', 'exampleType', 'exampleName', 'exampleNotes', { returnCard: false })

  // You can remove a story card
  // removeStoryCard(0)

  // You can update a story card
  // updateStoryCard(0, 'exampleKey', 'exampleEntry', 'exampleType', 'exampleName', 'exampleNotes')

  // You can read additional information from the current info.
  // info.actionCount is the number of actions in the adventure so far.
  // info.characters is an array of the character names for multiplayer adventures.
  // info.memoryLength (deprecated) is the same value as info.contextTokens.
  // info.contextTokens is the size, in tokens, of the context built for this turn.
  // info.maxChars is the maximum length that text can be. The server will truncate the text you return to this length.
  // info.storyModel contains information about the story AI model: { name: 'Dynamic Small', version: '1.0.0' }
  // log(info)

  // You can append to the player's context text
  // const newText = `${text}\nI see you...`
  // return { text: newText }

  // You can stop the action from proceeding
  // return { stop: true }

  // You can let the action proceed as normal
  return { text }
}

// Don't modify this part
modifier(text)
