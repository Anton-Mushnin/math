import { grades, type Question, type Topic } from './engine'

const random = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1))
const printed = (value: number) => value < 0 ? `(−${-value})` : String(value)

export const topics: readonly Topic[] = [
  {
    id: 'arithmetic-demo',
    title: 'Arithmetic Playground',
    description: 'Follow the path through three missions and put your mental math to the test.',
    demo: true,
    grades,
    missions: [
      {
        id: 'number-trail',
        title: 'Number Trail',
        description: 'Warm up with quick addition and subtraction.',
        generate(grade): Question {
          const range = (grade - 5) * 12
          const a = random(4, range)
          const b = random(2, grade === 6 ? a : range)
          const add = Math.random() < 0.5
          const answer = add ? a + b : a - b
          const prompt = `${a} ${add ? '+' : '−'} ${b}`
          return { kind: 'integer', prompt, answer, explanation: `${prompt} = ${answer}.` }
        },
      },
      {
        id: 'factor-bridge',
        title: 'Factor Bridge',
        description: 'Cross the bridge with multiplication and exact division.',
        prerequisite: 'number-trail',
        generate(grade): Question {
          const a = random(2, grade + 3)
          const b = random(2, grade + 4)
          const divide = Math.random() < 0.5
          const prompt = divide ? `${a * b} ÷ ${b}` : `${a} × ${b}`
          const answer = divide ? a : a * b
          return { kind: 'integer', prompt, answer, explanation: `${a} × ${b} = ${a * b}${divide ? `, so ${prompt} = ${answer}` : ''}.` }
        },
      },
      {
        id: 'integer-peak',
        title: 'Integer Peak',
        description: 'Reach the summit with signed numbers and order of operations.',
        prerequisite: 'factor-bridge',
        generate(grade): Question {
          const a = random(-grade * 2, grade * 2)
          const b = random(2, grade)
          const c = random(-grade, grade)
          const product = b * c
          const answer = a + product
          return {
            kind: 'integer', prompt: `${printed(a)} + ${b} × ${printed(c)}`, answer,
            explanation: `Multiply first. ${b} × ${printed(c)} = ${product}. Then ${printed(a)} + ${printed(product)} = ${answer}.`,
          }
        },
      },
    ],
  },
]
