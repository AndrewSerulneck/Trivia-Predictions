import { describe, expect, it } from "vitest";
import { cleanTopic, matchesTopic, topicKey } from "@/lib/question-variety/topics.cjs";

// Phase 1 of docs/question-topic-stop-plan.md: which questions are about a stopped topic.
const inQuestion = (topic: string, question: string) => matchesTopic(topic, { subject: "Something else", answer: "Another thing", question });
const inSubject = (topic: string, subject: string) => matchesTopic(topic, { subject, answer: "Another thing", question: "Who did it?" });

describe("cleanTopic", () => {
  it("cleans spacing and keys like a subject", () => {
    expect(cleanTopic("  The   Beatles ")).toEqual({ term: "The Beatles", key: "beatles" });
    expect(topicKey("Beyoncé")).toBe("beyonce");
    expect(cleanTopic("U2")).toEqual({ term: "U2", key: "u2" });
  });

  it("refuses what can't be a topic", () => {
    for (const value of [null, 7, "", " a ", "?!", "C++", "The X", "東京", "x".repeat(81), "&".repeat(80)]) expect(cleanTopic(value)).toBeNull();
    expect(cleanTopic("x".repeat(80))).not.toBeNull();
  });
});

describe("matchesTopic: subject and answer", () => {
  it("matches the subject however it is written", () => {
    expect(inSubject("the beatles", "The Beatles")).toBe(true);
    expect(inSubject("beyonce", "Beyoncé")).toBe(true);
    expect(inSubject("Guns N' Roses", "Guns N’ Roses")).toBe(true);
    expect(inSubject("Octopus", "Octopus anatomy")).toBe(true);
    expect(inSubject("Star Wars", "Star Wars: A New Hope")).toBe(true);
    expect(inSubject("Titanic", "RMS Titanic")).toBe(true);
    expect(inSubject("Queen", "Queen (band)")).toBe(true);
    expect(inSubject("cat", "Sphynx cat")).toBe(true);
  });

  it("doesn't take a one-word topic for part of another name", () => {
    expect(inSubject("Prince", "Prince Harry")).toBe(false);
    expect(inSubject("Prince", "William, Prince of Wales")).toBe(false);
    expect(inSubject("Harry", "Prince Harry")).toBe(false);
    expect(inSubject("Jordan", "Michael B. Jordan")).toBe(false);
    expect(inSubject("Red", "Red Sox")).toBe(false);
    expect(inSubject("Cat", "Catherine the Great")).toBe(false);
  });

  it("matches the answer only when it is the topic, or holds a longer one", () => {
    const answer = (topic: string, value: string) => matchesTopic(topic, { subject: "Other", answer: value, question: "Which one?" });
    expect(answer("The Who", "The Who")).toBe(true);
    expect(answer("Queen", "Queen Victoria")).toBe(false);
    expect(answer("Taylor Swift", "Taylor Swift and Ed Sheeran")).toBe(true);
    expect(answer("South Korea", "South Korean won")).toBe(false);
  });

  it("treats a number as a subject, never as an answer", () => {
    expect(matchesTopic("1984", { subject: "1984", answer: "George Orwell", question: "Who wrote it?" })).toBe(true);
    expect(matchesTopic("1984", { subject: "Los Angeles Olympics", answer: "1984", question: "In what year were they held?" })).toBe(false);
    expect(inQuestion("Apollo 1", "Which mission followed Apollo 11?")).toBe(false);
    expect(inQuestion("Apollo 11", "Who commanded Apollo 11?")).toBe(true);
  });

  it("matches a number only as the whole subject", () => {
    expect(inSubject("1984", "1984")).toBe(true);
    expect(inSubject("1984", "1984 Summer Olympics")).toBe(false);
    expect(inSubject("24", "24 Hours of Le Mans")).toBe(false);
    expect(inSubject("1984 Summer Olympics", "1984 Summer Olympics medals")).toBe(true);
  });

  it("copes with missing fields", () => {
    expect(matchesTopic("Queen", {})).toBe(false);
    expect(matchesTopic("Queen", { subject: null, answer: null, question: null })).toBe(false);
    expect(matchesTopic("", { subject: "", answer: "", question: "" })).toBe(false);
  });
});

describe("matchesTopic: the question's words", () => {
  it("finds a longer topic as whole words, in any case", () => {
    expect(inQuestion("moon landing", "What year was the first Moon landing?")).toBe(true);
    expect(inQuestion("Taylor Swift", "What is Taylor Swift's 2014 album?")).toBe(true);
    expect(inQuestion("Schindler's List", "Who directed 'Schindler's List'?")).toBe(true);
    expect(inQuestion("South Korea", "What do South Koreans call it?")).toBe(false);
  });

  it("finds a one-word topic used as a name", () => {
    for (const [topic, question] of [
      ["The Beatles", "Who was the original drummer for The Beatles?"],
      ["Beatles", "Which Beatles album came first?"],
      ["Queen", "Who sang lead for the band Queen?"],
      ["Queen", "What is Queen's longest hit?"],
      ["Queen", "Which Queen song opens with 'Is this the real life'?"],
      ["Dune", "Who scored 'Inception', 'Dune', and 'Interstellar'?"],
      ["Dune", "Who stars in Denis Villeneuve's Dune?"],
      ["Dre", "Which rapper worked with Eminem and 'Dre'?"],
    ]) expect([topic, question, inQuestion(topic, question)]).toEqual([topic, question, true]);
  });

  it("leaves other uses of the word alone", () => {
    for (const [topic, question] of [
      ["Queen", "How long did Queen Elizabeth reign?"],
      ["Queen", "Queen Elizabeth II marked what jubilee in 2022?"],
      ["Queen", "Which queen ruled Egypt?"],
      ["Queen", "Who is the 'Queen of Jazz'?"],
      ["Prince", "Who married Prince Harry in 2018?"],
      ["Prince", "Which show was The Fresh Prince of Bel-Air?"],
      ["Prince", "Who was Prince of the Netherlands?"],
      ["Harry", "Prince Harry wrote what memoir?"],
      ["Jordan", "What film won Michael B. Jordan an Oscar?"],
      ["Mercury", "Which band did Freddie Mercury lead?"],
      ["Red", "What gas do red blood cells carry?"],
      ["Spider", "Who plays Spider-Man?"],
      // The first word is always capitalised, so it proves nothing; the subject and answer still count.
      ["Queen", "Queen bees live how long?"],
    ]) expect([topic, question, inQuestion(topic, question)]).toEqual([topic, question, false]);
  });

  it("doesn't take the first word of a later sentence or a quotation for a name", () => {
    for (const [topic, question] of [
      ["The Who", "This painter cut off part of his ear. Who is he?"],
      ["The Who", "He said 'I am your father.' Who is he?"],
      ["It", "Which novelist opened a book with the line, 'It was the best of times'?"],
      ["It", "Who leads the NFL in scoring? Hint: It was a kicker."],
      ["It", "Which novelist opened a book with the line, “It was the best of times”?"],
    ]) expect([topic, question, inQuestion(topic, question)]).toEqual([topic, question, false]);
    for (const [topic, question] of [
      ["The Who", "Which drummer played with The Who?"],
      ["It", "In Stephen King's 'It,' what name does the evil clown use?"],
      ["Queen", "Who won the 1985 charity match of Genesis vs. Queen?"],
      ["Turkey", "Which country is larger: Turkey or Pakistan?"],
      ["Queen", "They played Live Aid. What is Queen's longest hit?"],
    ]) expect([topic, question, inQuestion(topic, question)]).toEqual([topic, question, true]);
  });
});
