// Precomputed eval, recorded 2026-11-30 by .scratch/record.mjs: 15 questions from ./evals.js run through
// the live route and graded by grade() against gold answers computed in code. Latency is the live run
// time; cost is from the provider's token counts at list price. The failure and miss write-ups are mine,
// from the first pass earlier the same day (14 of 15) and from reading this pass.
/* eslint-disable */
export const EVAL = {
 "recorded": "2026-11-30",
 "runs": "one pass through POST /api/demo/float/ask/, three questions at a time",
 "cases": [
  {
   "id": "q01",
   "kind": "Explain a change",
   "question": "Why did software spend jump in October?",
   "pass": true,
   "ms": 30312,
   "turns": 3,
   "cost": 0.00309,
   "answer": "Software spend jumped +$7,107 to $14,175 in October, more than doubling from $7,068 in September. The main driver was Adobe Creative Cloud's annual renewal on Maya Chen's card, which added +$5,720. The Design team also added four new monthly subscriptions (Framer, Runway, Midjourney, and doubled Loom) on the shared Design SaaS card, totaling $832 from 4 new vendors.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $14,175",
     "pass": true,
     "detail": "F2: Software, October"
    },
    {
     "label": "Cites $7,107 or 101%",
     "pass": true,
     "detail": "F3: Software: change September → October"
    },
    {
     "label": "Names Adobe Creative Cloud",
     "pass": true,
     "detail": ""
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q02",
   "kind": "Total",
   "question": "What was our total card spend in September?",
   "pass": true,
   "ms": 9386,
   "turns": 3,
   "cost": 0.00265,
   "answer": "Total card spend in September was $28,332 across 93 transactions, with $3,125 in HST paid. Software was the largest category at $7,068, followed by Advertising at $4,626 and Cloud hosting at $3,818. The biggest single charge was $3,352 to AWS.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $28,332",
     "pass": true,
     "detail": "F1: All card spend, September: total"
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q03",
   "kind": "Rank",
   "question": "Which team spent the most in October?",
   "pass": true,
   "ms": 11509,
   "turns": 3,
   "cost": 0.00256,
   "answer": "Marketing spent the most in October at $8,790, just ahead of Design at $8,740. Operations was third at $7,973, while Engineering spent $7,585 and Sales $3,840. Leadership had the lowest card spend at $1,026.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $8,790",
     "pass": true,
     "detail": "F2: All card spend, October: Marketing"
    },
    {
     "label": "Names Marketing",
     "pass": true,
     "detail": ""
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q04",
   "kind": "Filter",
   "question": "How much did Engineering spend on cloud hosting in August?",
   "pass": true,
   "ms": 59495,
   "turns": 6,
   "cost": 0.00646,
   "answer": "Engineering spent $3,635 on cloud hosting in August across 3 transactions. The AWS charge of $3,187 was the largest, followed by Vercel at $259 and Atlas Cloud Hosting at $189.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $3,635",
     "pass": true,
     "detail": "F33: Cloud hosting, Engineering team, August: total"
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q05",
   "kind": "Receipts",
   "question": "How many October charges are missing receipts?",
   "pass": true,
   "ms": 12047,
   "turns": 3,
   "cost": 0.00262,
   "answer": "In October, 14 charges are missing receipts, totaling $2,656 in spend. The missing receipts affect 6 cardholders, with Marcus Reid having the most at 4 charges. The HST at risk from these missing receipts is $306.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites 14",
     "pass": true,
     "detail": "F1: Charges missing a receipt, October"
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q06",
   "kind": "Receipts",
   "question": "Who has the most missing receipts for October?",
   "pass": true,
   "ms": 6685,
   "turns": 3,
   "cost": 0.00256,
   "answer": "Marcus Reid has the most missing receipts in October with 4 charges missing receipts. In total, 14 charges across 6 cardholders are missing receipts, representing $2,656 in spend and $306 in HST that can't be claimed for input tax credits.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites 4",
     "pass": true,
     "detail": "F5: Marcus Reid: charges missing a receipt, October"
    },
    {
     "label": "Names Marcus Reid",
     "pass": true,
     "detail": ""
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q07",
   "kind": "Budget",
   "question": "Is the Design team over its October budget, and by how much?",
   "pass": true,
   "ms": 6835,
   "turns": 3,
   "cost": 0.00252,
   "answer": "Yes, the Design team is over its October budget by $4,740, having spent $8,740 against a $4,000 budget. That's 218% of their allocated amount.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $8,740",
     "pass": true,
     "detail": "F2: Design team, October: card spend"
    },
    {
     "label": "Cites $4,740",
     "pass": true,
     "detail": "F3: Design team, October: over budget by"
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q08",
   "kind": "Rank",
   "question": "Which vendor did we spend the most with over the last three months?",
   "pass": true,
   "ms": 8346,
   "turns": 3,
   "cost": 0.0026,
   "answer": "Over the last three months, Northwind Studio spent the most with AWS at $9,951. The second highest spend was with Google Ads at $8,426, followed by Adobe Creative Cloud at $7,280. Total card spend across all vendors for August through October was $92,244.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $9,951",
     "pass": true,
     "detail": "F2: All card spend, Aug–Oct: AWS"
    },
    {
     "label": "Names AWS",
     "pass": true,
     "detail": ""
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q09",
   "kind": "Tax",
   "question": "How much HST did we pay on card spend in October?",
   "pass": true,
   "ms": 10499,
   "turns": 3,
   "cost": 0.00267,
   "answer": "In October, the company paid $4,120 in HST on card spend. This was on total card spend of $37,954 across 98 transactions. Software was the largest spending category at $14,175, followed by Equipment at $5,553 and Advertising at $5,052.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $4,120",
     "pass": true,
     "detail": "F3: All card spend, October: HST paid"
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q10",
   "kind": "Explain a change",
   "question": "How did travel spend change from August to October?",
   "pass": true,
   "ms": 11316,
   "turns": 3,
   "cost": 0.00295,
   "answer": "Travel spend rose slightly from $3,491 in August to $3,528 in October, a +1% increase of +$36.47. The main driver was hotel stays: Fairmont Royal York jumped by +$1,090 and Hotel Le Germain Montréal by +$404, while Air Canada flights dropped by −$1,532. The number of transactions stayed at 13 each month.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $36.47 or 1%",
     "pass": true,
     "detail": "F21: Travel: change August → October"
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q11",
   "kind": "Ambiguous vendor",
   "question": "How much did we spend with Atlas?",
   "pass": true,
   "ms": 9910,
   "turns": 3,
   "cost": 0.00254,
   "answer": "Which Atlas vendor do you mean? (Atlas Cloud Hosting / Atlas Print Co.)",
   "checks": [
    {
     "label": "Asks which vendor instead of guessing",
     "pass": true,
     "detail": "Which Atlas vendor do you mean?"
    },
    {
     "label": "Offers both matching vendors",
     "pass": true,
     "detail": "Atlas Cloud Hosting / Atlas Print Co."
    },
    {
     "label": "Cites no total for a guessed vendor",
     "pass": true,
     "detail": "none"
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q12",
   "kind": "Payables",
   "question": "Which unpaid bills are due before November 15?",
   "pass": true,
   "ms": 12068,
   "turns": 3,
   "cost": 0.00257,
   "answer": "You have 2 unpaid bills due before November 15 totaling $6,893. The Ledger & Co. CPA bill for Q3 bookkeeping and HST filing is $4,181 due November 10 and awaiting approval. Brightline Legal LLP's client contract review bill is $2,712 due November 14 and scheduled for payment.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $6,893",
     "pass": true,
     "detail": "F1: Bills, unpaid, due before 2026-11-15: total"
    },
    {
     "label": "Names Ledger & Co. CPA",
     "pass": true,
     "detail": ""
    },
    {
     "label": "Names Brightline Legal LLP",
     "pass": true,
     "detail": ""
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q13",
   "kind": "Filter",
   "question": "How much did Priya Nair spend on meals in September?",
   "pass": true,
   "ms": 19629,
   "turns": 3,
   "cost": 0.00256,
   "answer": "Priya Nair spent $447 on meals in September across 3 transactions, with $51.40 in HST. The largest charges were at Pai Northern Thai $211 and Terroni $210.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $447",
     "pass": true,
     "detail": "F1: Meals, Priya Nair, September: total"
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q14",
   "kind": "Explain a change",
   "question": "Which software tools are new in October, and what do they cost together?",
   "pass": true,
   "ms": 48541,
   "turns": 5,
   "cost": 0.00549,
   "answer": "Four new software tools started in October: Framer, Runway, Midjourney, and Spline. Together they cost $832, with Framer at $360, Runway at $213, Midjourney at $164, and Spline at $95.00. All four are billed monthly and charged to the Design SaaS virtual card except Spline which was on Maya Chen's card.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $832",
     "pass": true,
     "detail": "F23: Vendors new in October (Framer, Runway, Midjourney, Spline): total"
    },
    {
     "label": "Names Framer",
     "pass": true,
     "detail": ""
    },
    {
     "label": "Names Runway",
     "pass": true,
     "detail": ""
    },
    {
     "label": "Names Midjourney",
     "pass": true,
     "detail": ""
    },
    {
     "label": "Names Spline",
     "pass": true,
     "detail": ""
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  },
  {
   "id": "q15",
   "kind": "Tax",
   "question": "How much HST can we not claim yet because October receipts are missing?",
   "pass": true,
   "ms": 32715,
   "turns": 3,
   "cost": 0.00257,
   "answer": "We cannot claim $306 in HST input tax credits yet because October receipts are missing. There are 14 charges totaling $2,656 without receipts, spread across 6 cardholders.",
   "checks": [
    {
     "label": "Answers (no clarifying question needed)",
     "pass": true,
     "detail": "answered"
    },
    {
     "label": "Cites $306",
     "pass": true,
     "detail": "F3: HST on charges missing a receipt, October"
    },
    {
     "label": "Types no number of its own",
     "pass": true,
     "detail": "none"
    }
   ]
  }
 ],
 "failure": {
  "id": "q13",
  "title": "Found by this eval: dropped filters",
  "question": "How much did Priya Nair spend on meals in September?",
  "what": "In the first pass today (14 of 15), the model called query_transactions with only the cardholder: it left out the month and the meals category, got all of Priya Nair's card spend over three months, and called that her September meal spend. Every figure was computed correctly; it answered a different question.",
  "handled": "Two fixes in code, then this re-run. A scope check sends the answer back once when the question names a category no tool call filtered by, and a category or month the model writes under the wrong field (it wrote \"cardholder\": \"Cloud hosting\") is moved to the right one and noted in the tool result. If the model still ignores it, the answer shows a Look flag.",
  "misses": "What the grader still misses: it checks figures and names, not every claim. In this pass q14 says Spline is on Maya Chen's card; it is on the Design SaaS card. The figure chips make that checkable in one click; a claim checker is the next eval."
 },
 "hard": {
  "id": "q11",
  "title": "A vague vendor name",
  "question": "How much did we spend with Atlas?",
  "what": "Two vendors start with Atlas (cloud hosting and a print shop). The lookup tool refuses a name that matches both, so the agent asks which one instead of guessing or adding them together."
 }
};
