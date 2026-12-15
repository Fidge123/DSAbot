import type { Conversation } from "./transcript.ts";

export const conversations: Record<string, Conversation[]> = {
  "examples from the README": [
    [["1d6", [4]]],
    [["3d20", [5, 19, 3]]],
    [["3w20", [8, 19, 18]]],
    [["3D20 +1", [8, 10, 4]]],
    [["d20-1-2", [20]]],
    [["3d6+3 Axt", [5, 1, 4]]],
    [["12,12,14 @ 4 - 1", [11, 5, 13]]],
    [["14 14 15 @ 10-1-2 Kraftakt", [8, 12, 13]]],
    [["14 14 15 @ 10 -3 +2FP Fertigkeitsspezialisierung", [15, 20, 12]]],
    [["4 5 15 @ 12 -4", [19, 2, 14]]],
    [["14 14 15 @ 17 -2", [15, 18, 15]]],
    [["force 14 14 15 @ 17 -2", [16, 9, 17]]],
    [["S5x5KR 12,12,12@2 Wildnisleben", [9, 10, 6, 8, 5, 8, 6, 5, 3, 18, 7, 10, 1, 14, 5, 20, 1, 9]]],
    [["12,12 - 1", [4, 20]]],
    [["14 14 15 -1-2 Kraftakt", [7, 1, 17]]],
    [["17-4 Wuchtschlag II", [12]]],
    [["8 -3 -2 -4 Angst Schmerz WuchtschlagII", [17]]],
    [["11-4 Parieren gegen Finte 2", [6]]],
  ],
  "only one to run some code: dice rolls and other text": [
    [["hello"]],
    [["3d0"]],
    [["(1+2)*3"]],
    [["4/0"]],
    [["10/4"]],
    [["-d6", [2]]],
  ],
  "only one to run some code: skill and cumulative checks": [
    [
      [
        "force S10x25h 8,12,8 @ 8 -1 Wildnisleben",
        [7, 12, 16, 6, 5, 2, 3, 13, 13, 7, 6, 14, 18, 20, 11, 11, 10, 19, 4, 19, 19, 1, 11, 13, 12, 14, 2, 11, 18, 1],
      ],
    ],
  ],
  "only one to run some code: follow-ups": [
    [["12,12 - 1", [12, 11]], ["fate rrr"]],
    [
      ["17-4 Wuchtschlag II", [8]],
      ["repeat", [20, 19]],
    ],
    [["S5x5KR 12,12,12@2 Wildnisleben", [8, 13, 17, 12, 5, 16, 1, 5, 11, 18, 9, 19, 18, 10, 3, 4, 1, 10]], ["force"]],
    [
      ["11-4 Parieren gegen Finte 2", [1, 2]],
      ["Repeat", [14]],
    ],
    [["11-4 Parieren gegen Finte 2", [1, 15]], ["Begabung 2"]],
    [["14 14 15 @ 0 Kraftakt", [20, 20, 1]], ["schips rrr"]],
    [
      ["8 8 8 @ 3 -5", [1, 1, 1]],
      ["unfähig", [12]],
    ],
    [["17-4 Wuchtschlag II", [20, 5]], ["begabung 1"]],
    [
      ["12,12,12 Probe", [1, 1, 5]],
      ["schips rrr", [10, 8, 6]],
    ],
    [["12,12,12 Probe", [20, 20, 5]], ["schips rrr"]],
    [["S3x1h 12,12,12@2", [1, 1, 5, 13, 12, 3, 15, 8, 14, 14, 2, 4]], ["unfähig"]],
    [["S3x1h 12,12,12@2", [20, 20, 5, 6, 10, 18]], ["begabung 1"]],
  ],
  "only one to run some code: several follow-ups": [
    [["note:schips_Alrik#123456789->1"], ["12,12,12@5", [11, 9, 2]], ["schips rrr", [19, 14, 17]], ["schips rrr"], ["notes"]],
    [
      ["3, 3, 17@1 - 1- 6", [11, 20, 13]],
      ["unfaehig", [12]],
      ["force"],
      ["retry", [6, 15, 1]],
      ["Begabung 2", [16]],
      ["schips rkr", [19, 18]],
    ],
    [
      ["F 12,19,18@16+0- 2 +2 -2FP", [13, 8, 8]],
      ["incompetent", [6]],
      ["Retry", [16, 15, 4]],
      ["incompetent", [2]],
    ],
  ],
  "only one to run some code: notes": [
    [["delete note test_blub"]],
    [["note AsP"], ["Notizen"]],
    [["notiz gold#1 = 13"], ["note:gold#1->24"], ["Note: gold#1->+3"], ["note gold#1"], ["delete notiz gold#1"]],
  ],
  "only one to run some code: statistics": [
    [["STATS"]],
    [["3d6", [2, 3, 4]], ["12,12,12@5", [3, 15, 11]], ["hz mensch mittel", [20]], ["2w20", [15, 2], "Ælfrida"], ["stats"]],
    [["2d4", [1, 4]], ["3d100", [10, 90, 51]], ["0d8"], ["d6", [6]], ["stats"]],
  ],
  "only one to run some code: hit zones": [
    [["hz mensch klein", [18]]],
    [["klein mensch tz", [2]]],
    [["trefferzone riesig mensch Angriff", [17]]],
  ],
  "only one to run some code: channel, help and wiki": [
    [["SUMMON"]],
    [["Help"]],
    [["WIKI ignifaxius"]],
    [["1d6", [6]], ["BEGONE"], ["1d6"], ["SUMMON"], ["1d6", [4]]],
  ],
  "only one with some spelling: dice rolls and other text": [[[" "]], [["w"]]],
  "only one with some spelling: skill and cumulative checks": [
    [["Sammelprobe 3 * 30 Min 12 13 14 @ 5", [17, 12, 19, 1, 8, 1, 13, 12, 3, 14, 10, 11]]],
    [["S 10 37SR 9,9,17@11 +1FP", [10, 6, 19, 13, 12, 19, 12, 3, 6, 20, 12, 20, 20, 13, 2]]],
  ],
  "only one with some spelling: hit zones": [
    [["small non-human tz", [7]]],
    [["hitzone Groß human", [15]]],
    [["kreatur hitzone groß", [8]]],
  ],
  "only one with some reply: dice rolls and other text": [
    [["5d10", [1, 9, 2, 9, 4]]],
    [["2d6d4", [3, 1, 4, 4]]],
    [["d20 - d6", [9, 1]]],
  ],
  "only one with some reply: attribute and generic checks": [[["1,2,3,4,5,6", [2, 12, 19, 20, 1, 8]]]],
  "only one with some reply: skill and cumulative checks": [
    [["12 13 14 @", [5, 15, 18]]],
    [["12,12,12@"]],
    [
      [
        "f Sammelprobe10 x 32h 10,15,10 @ 13 -3 Heilkunde Wunden",
        [20, 3, 2, 13, 18, 1, 11, 20, 17, 11, 19, 8, 4, 5, 3, 14, 8, 18, 17, 1, 17, 19, 3, 2, 18, 2, 15, 13, 8, 6, 19, 16, 17],
      ],
    ],
    [["f S 7x58 Min 16,15,13 @ 18 -3 +1FP Wildnisleben", [11, 14, 4, 9, 18, 18, 17, 7, 1, 20, 1, 15]]],
    [["force Sammelprobe5 x 4KR 15,13,12@10", [11, 18, 14, 15, 11, 12, 11, 8, 1, 19, 19, 8, 14, 6, 5]]],
  ],
  "only one with some reply: follow-ups": [
    [["14 14 15 @ 10-1-2 Kraftakt", [12, 15, 13]], ["chips kk"]],
    [["S5x5KR 12,12,12@2 Wildnisleben", [17, 14, 9, 15, 15, 1, 12, 8, 19, 11, 8, 11, 17, 4, 18, 7, 12, 1]], ["schips rkr"]],
    [["S5x5KR 12,12,12@2 Wildnisleben", [11, 12, 17, 3, 13, 10, 1, 13, 4, 12, 19, 20, 4, 6, 8, 18, 15, 16]], ["Schips r"]],
  ],
  "only one with some reply: several follow-ups": [
    [["18, 10, 5 @ 1 - 4 +2FP Kraftakt", [18, 17, 16]], ["aptitude 3", [11]], ["Repeat", [14, 5, 11]], ["Force"], ["Force"]],
    [
      ["F 15, 9, 17@20 + 4 - 4 -1FP Kraftakt", [18, 18, 12]],
      ["retry that", [16, 2, 16]],
      ["chips kk"],
      ["chips kk"],
      ["force it"],
    ],
    [
      ["7,20,5@14 -6 -0 äöü ß", [1, 8, 17]],
      ["repeat", [5, 2, 14]],
      ["Schips r", [5]],
      ["Retry", [17, 7, 7]],
      ["Retry", [20, 2, 18]],
    ],
    [
      ["6 13 14 @0+ 4 -2FP Klettern 2", [12, 14, 12]],
      ["aptitude 3", [7]],
      ["retry", [6, 6, 5]],
    ],
    [
      ["force 9, 2, 7 @17 - 4 - 2 -5 -2FP", [12, 5, 20]],
      ["Schips r", [17]],
      ["unfähig", [14]],
    ],
    [
      ["19,2,7@ 5- 5 +0-1", [13, 16, 15]],
      ["unfähig", [5]],
      ["Schips r", [7]],
    ],
    [
      ["F 15,20,5 @ 4 + 2 - 5 -1FP Kraftakt", [8, 18, 10]],
      ["Repeat", [15, 19, 6]],
      ["fate rrr", [12, 3, 10]],
      ["unfähig", [19]],
      ["Force"],
    ],
    [
      ["1,11,15 @ 3 -0 - 5 +3FP Gaukeleien (Jonglieren)", [7, 7, 12]],
      ["retry", [5, 12, 15]],
      ["Retry", [3, 17, 6]],
    ],
    [
      ["17 11 14@13-1 +2FP Gaukeleien (Jonglieren)", [17, 9, 15]],
      ["force it"],
      ["Repeat", [15, 20, 19]],
      ["force it"],
      ["Schips r", [17]],
      ["retry that", [14, 1, 8]],
    ],
  ],
  "only one with some reply: notes": [
    [["notes"]],
    [["note:gold#1->-1"], ["Note: gold#1->+3"], ["Note: gold#1->+3"], ["Note: gold#1->+3"], ["Notizen"]],
  ],
  "only one with some reply: hit zones": [
    [["trefferzone wesen riesig", [18]]],
    [["medium Mensch Angriff hz", [13]]],
    [["medium hitzone wesen", [9]]],
    [["hz non-humanoid riesig", [1]]],
  ],
};
