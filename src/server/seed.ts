import type { Course } from "@/schema/course";

/**
 * A worked example that ships with the tool. It is small on purpose, but it
 * exercises the whole model — an outcome, explanatory content, a decision that
 * branches to targeted coaching, a question with per-option feedback, and a
 * reflection — so a new author can see what "good" looks like before writing
 * anything themselves.
 */
export function seedCourse(): Course {
  const now = new Date().toISOString();
  return {
    id: "crs_example",
    title: "Keeping Escape Routes Clear",
    description:
      "A five-minute module on what to do when an escape route is obstructed. Built as a worked example of the Vivid Studio authoring model.",
    identifier: "keeping-escape-routes-clear",
    version: "1.0",
    language: "en-AU",
    outcomes: [
      {
        id: "out_act",
        statement: "Act immediately and appropriately when an escape route is obstructed.",
        evidence:
          "In a workplace situation, clears the obstruction or escalates it before leaving the area.",
      },
    ],
    theme: {
      brand: "#1f5f5b",
      brandContrast: "#ffffff",
      accent: "#b1481a",
      ink: "#16211f",
      surface: "#ffffff",
      muted: "#f2f6f5",
      fontHeading: "system-ui, sans-serif",
      fontBody: "system-ui, sans-serif",
      radius: 10,
      contentWidth: 720,
    },
    completion: { rule: "both", masteryScore: 80 },
    createdAt: now,
    updatedAt: now,
    sections: [
      {
        id: "sec_why",
        title: "Why this matters",
        lessons: [
          {
            id: "les_why",
            title: "The minutes that matter",
            purpose: "explain",
            outcomeIds: ["out_act"],
            branchTargetOnly: false,
            blocks: [
              {
                id: "b_why_1",
                type: "text",
                text: "An escape route only works if it is clear at the moment someone needs it. Nobody plans to leave a pallet in a doorway. It happens because the job in front of you feels more urgent than the emergency that has not happened yet.",
              },
              {
                id: "b_why_2",
                type: "keyPoints",
                title: "The essentials",
                points: [
                  "An escape route must stay clear at **all** times, not just during an evacuation.",
                  "In smoke, people move slowly and cannot see obstructions.",
                  "Anyone who notices an obstruction owns it until it is cleared or reported.",
                ],
              },
              {
                id: "b_why_3",
                type: "callout",
                tone: "important",
                title: "The rule in one line",
                body: "If you can move it safely, move it now. If you cannot, report it before you leave the area.",
              },
            ],
          },
        ],
      },
      {
        id: "sec_decide",
        title: "Make the call",
        lessons: [
          {
            id: "les_decide",
            title: "End of shift",
            purpose: "decide",
            outcomeIds: ["out_act"],
            branchTargetOnly: false,
            blocks: [
              {
                id: "b_scenario",
                type: "scenario",
                situation:
                  "It is 6:10pm and you are the last one out. Walking past the rear corridor you see a stack of empty pallets pushed against the fire exit. Moving them would take about two minutes. Your lift is waiting in the car park.",
                prompt: "What do you do?",
                allowRetry: true,
                scoreKey: "safety",
                outcomeId: "out_act",
                choices: [
                  {
                    id: "ch_move",
                    text: "Move the pallets clear of the exit, then log it so it does not recur",
                    consequence:
                      "The exit is clear in under two minutes. Your note prompts a conversation the next morning about where empties should go.",
                    why: "You dealt with the immediate risk and the cause. Logging it is what stops the same stack appearing next Friday.",
                    scoreDelta: 2,
                    quality: "best",
                    destination: null,
                  },
                  {
                    id: "ch_report",
                    text: "Leave them, but call the site supervisor on your way out",
                    consequence:
                      "The supervisor says they will look at it in the morning. The exit stays blocked overnight while the cleaning crew is on site.",
                    why: "Reporting is better than nothing, but it left a live risk in place for people who were still in the building. Report when you genuinely cannot move it safely.",
                    scoreDelta: 0,
                    quality: "acceptable",
                    destination: "les_coaching",
                  },
                  {
                    id: "ch_leave",
                    text: "Leave it — the morning shift stacks them there every week anyway",
                    consequence:
                      "The exit stays blocked. At 9:40pm a fault alarm sounds and two cleaners take the long route to the front of the building.",
                    why: "A hazard being normal is not the same as it being safe. Recurrence is a reason to escalate it, not a reason to accept it.",
                    scoreDelta: -2,
                    quality: "poor",
                    destination: "les_coaching",
                  },
                ],
              },
            ],
          },
          {
            id: "les_coaching",
            title: "Why waiting does not work",
            purpose: "practise",
            outcomeIds: ["out_act"],
            // Only learners who chose to wait see this — targeted remediation
            // rather than a lecture everyone must sit through.
            branchTargetOnly: true,
            blocks: [
              {
                id: "b_coach_1",
                type: "text",
                text: "The gap between noticing a hazard and acting on it is where most incidents live. Overnight, out of hours and during handovers are exactly when nobody is watching.",
              },
              {
                id: "b_coach_2",
                type: "accordion",
                title: "Common reasoning, and what is wrong with it",
                items: [
                  {
                    id: "acc_1",
                    summary: "“Someone else will move it”",
                    detail:
                      "Everyone who walks past can reason the same way. The obstruction survives every one of them.",
                  },
                  {
                    id: "acc_2",
                    summary: "“It is only for one night”",
                    detail:
                      "An alarm does not check the roster. The cleaning crew, contractors and security are all in the building after you leave.",
                  },
                  {
                    id: "acc_3",
                    summary: "“It is not my area”",
                    detail:
                      "Escape routes are shared infrastructure. Whoever sees the obstruction is the person best placed to deal with it.",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: "sec_check",
        title: "Check and reflect",
        lessons: [
          {
            id: "les_check",
            title: "Check your judgement",
            purpose: "check",
            outcomeIds: ["out_act"],
            branchTargetOnly: false,
            blocks: [
              {
                id: "b_mcq",
                type: "mcq",
                stem: "You find a delivery cage in front of a fire door. It is heavy and you cannot move it on your own. What is the right next step?",
                multiple: false,
                shuffle: false,
                attempts: 2,
                feedbackTiming: "immediate",
                points: 1,
                outcomeId: "out_act",
                practiceOnly: false,
                options: [
                  {
                    id: "o_help",
                    text: "Get help to move it now, and report it if help is not available",
                    correct: true,
                    feedback:
                      "Yes. You cannot move it alone, so the obstruction has to be escalated straight away rather than left until it is convenient.",
                  },
                  {
                    id: "o_note",
                    text: "Add it to the maintenance list for the week",
                    correct: false,
                    feedback:
                      "A weekly list does not match the risk. A blocked fire door needs to be resolved in minutes or escalated immediately.",
                  },
                  {
                    id: "o_sign",
                    text: "Put a sign on it directing people to another exit",
                    correct: false,
                    feedback:
                      "A sign relies on people reading it, in an emergency, possibly in smoke. It warns about the hazard without removing it.",
                  },
                  {
                    id: "o_move",
                    text: "Try to shift it yourself anyway",
                    correct: false,
                    feedback:
                      "Fixing one hazard by creating another is not a trade worth making. Get help, or escalate.",
                  },
                ],
              },
            ],
          },
          {
            id: "les_reflect",
            title: "Take it back to work",
            purpose: "reflect",
            outcomeIds: [],
            branchTargetOnly: false,
            blocks: [
              {
                id: "b_reflect",
                type: "reflection",
                prompt:
                  "Where in your own area does something regularly end up where it should not? What is the one change that would stop it recurring?",
                placeholder: "The spot, and the change…",
                minWords: 20,
              },
            ],
          },
        ],
      },
    ],
  };
}
