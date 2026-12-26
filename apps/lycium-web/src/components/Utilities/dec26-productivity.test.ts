import {describe, it, expect} from "vitest";
import {recurrenceSpawnOnComplete, removeStudyChecklistItem, type StudyTaskData} from "./studyTaskModel";
import {weeklyWorkload,formatAcademicTime,type AcademicEvent} from "./academicPlannerModel";
describe("production planner regressions",()=>{
 it("reopening and completing a recurrence does not duplicate its next occurrence",()=>{
  const base:StudyTaskData={tasks:[{id:"t",title:"Read",listId:"inbox",dueDate:"2027-01-02",priority:"medium",urgent:false,important:false,done:false,stage:"todo",createdAt:1,recurrence:"daily",checklist:[{id:"s",title:"Study",done:true}]}],lists:[{id:"inbox",name:"Inbox"}]};
  let next=recurrenceSpawnOnComplete(base,"t");
  expect(next.tasks[1]).toMatchObject({dueDate:"2027-01-03",done:false,stage:"todo",checklist:[{id:"s",done:false}]});
  next=recurrenceSpawnOnComplete(recurrenceSpawnOnComplete(next,"t"),"t");
  expect(next.tasks).toHaveLength(2);
  expect(removeStudyChecklistItem(next,next.tasks[1]!.id,"s").tasks[1]!.checklist).toEqual([]);
  for (let i=0;i<365;i++) next=recurrenceSpawnOnComplete(next,next.tasks.at(-1)!.id);
  expect(next.tasks).toHaveLength(367);
  expect(next.tasks.at(-1)!.id).toMatch(/^t-r-\d{4}-\d{2}-\d{2}$/);
 });
 it("isolates Monday–Sunday and displays non-hour times",()=>{
 const event=(date:string):AcademicEvent=>({id:date,title:"Class",course:"",date,kind:"class",startMinute:570,endMinute:630});
 expect(weeklyWorkload([event("2027-01-10"),event("2027-01-11"),event("2027-01-17"),event("2027-01-18")],"2027-01-12").hours).toBe(2);
 expect(formatAcademicTime(570,630)).toBe("9:30 AM–10:30 AM");
 });
});
