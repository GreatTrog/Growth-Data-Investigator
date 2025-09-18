import React, { useMemo, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceArea, BarChart, Bar } from "recharts";
import { Info, CheckSquare, Square } from "lucide-react";

/*
 * Growth Data Investigator — v9 (No report; tidier header)
 * - Removed all printable report code and buttons.
 * - Cleaned title/description to briefly explain functionality.
 * - Kept diaries, per‑child variation, colour coding, and zoomable Y‑axis for Child Height.
 */

// ------------------ Helpers ------------------
const round2 = (n) => Math.round(n * 100) / 100;

const P = (id, name, sex) => ({ id, name, sex });

// People roster (Poppy & Ella, no Bella/Daisy)
const PEOPLE = [
  P("ava",   "Ava",   "F"),
  P("poppy", "Poppy", "F"),
  P("chloe", "Chloe", "F"),
  P("ella",  "Ella",  "F"),
  P("max",   "Max",   "M"),
  P("noah",  "Noah",  "M"),
  P("oscar", "Oscar", "M"),
  P("rory",  "Rory",  "M"),
];

// Distinct palette
const COLOURS = {
  ava:   "#1f77b4", // blue
  poppy: "#ff7f0e", // orange
  chloe: "#2ca02c", // green
  ella:  "#d62728", // red
  max:   "#9467bd", // purple
  noah:  "#8c564b", // brown
  oscar: "#e377c2", // pink
  rory:  "#17becf", // teal
};

// ------------------ DATA GENERATORS (deterministic, no randomness) ------------------

// CHILD HEIGHT (7–16): build per-person increments with spurt window, then cumulatively sum
const CHILD_AGES = [7,8,9,10,11,12,13,14,15,16];

// Baseline increments per year before any spurt (cm/year) — gentle growth
const BASE_INCR = { 7:6, 8:5, 9:5, 10:4, 11:5, 12:5, 13:5, 14:4, 15:3, 16:2 };

// Person profiles: spurt windows (inclusive of start, exclusive of end), extra cm per year during spurt, base start height and final adjusters
const CHILD_PROFILES = {
  // Girls: earlier spurt windows
  ava:   { startHeight: 124, spurt:[11,13], boost: [4,6],   finalAdj: 0 },
  poppy: { startHeight: 123, spurt:[10,13], boost: [3,5,4], finalAdj: 1 },
  chloe: { startHeight: 125, spurt:[11,13], boost: [3,5],   finalAdj: -1 },
  ella:  { startHeight: 124, spurt:[12,14], boost: [5,6],   finalAdj: 2 },
  // Boys: later spurt windows
  max:   { startHeight: 126, spurt:[13,15], boost: [5,7],   finalAdj: 3 },
  noah:  { startHeight: 125, spurt:[13,15], boost: [4,6],   finalAdj: 0 },
  oscar: { startHeight: 124, spurt:[12,15], boost: [3,5,4], finalAdj: 1 },
  rory:  { startHeight: 123, spurt:[14,16], boost: [6,4],   finalAdj: -2 },
};

function buildChildHeightSeriesFor(person){
  const prof = CHILD_PROFILES[person.id];
  const points = [];
  let h = prof.startHeight;
  points.push({ x: CHILD_AGES[0], y: round2(h) });
  for(let i=1;i<CHILD_AGES.length;i++){
    const age = CHILD_AGES[i];
    let inc = BASE_INCR[CHILD_AGES[i-1]];
    const prevAge = CHILD_AGES[i-1];
    if(prevAge >= prof.spurt[0] && prevAge < prof.spurt[1]){
      const idx = prevAge - prof.spurt[0];
      const extra = prof.boost[idx] ?? prof.boost[prof.boost.length-1];
      inc += extra;
    }
    h += inc;
    points.push({ x: age, y: round2(h) });
  }
  const finalAdj = prof.finalAdj;
  if(finalAdj !== 0){ points[points.length-1].y = round2(points[points.length-1].y + finalAdj); }
  return points;
}

// BABY MASS (0–12 months)
const MONTHS = Array.from({length:13}, (_,i)=>i); // 0..12
const MASS_PROFILES = {
  ava:   { start:3.2, gains:[0.9,0.7,0.6,0.5,0.4,0.35,0.3,0.25,0.25,0.2,0.2,0.2], dip:{ m:7, d:-0.25 } },
  poppy: { start:3.6, gains:[0.8,0.7,0.65,0.55,0.45,0.35,0.3,0.3,0.25,0.2,0.2,0.15], dip:{ m:5, d:-0.2 } },
  chloe: { start:3.1, gains:[0.8,0.75,0.6,0.5,0.45,0.4,0.35,0.3,0.25,0.2,0.2,0.2], dip:null },
  ella:  { start:3.4, gains:[0.9,0.8,0.65,0.55,0.5,0.45,0.35,0.3,0.25,0.25,0.2,0.2], dip:{ m:9, d:-0.3 } },
  max:   { start:3.5, gains:[0.9,0.8,0.7,0.6,0.5,0.45,0.4,0.3,0.3,0.25,0.2,0.2], dip:{ m:6, d:-0.25 } },
  noah:  { start:3.3, gains:[0.85,0.75,0.65,0.55,0.45,0.4,0.35,0.3,0.25,0.2,0.2,0.2], dip:{ m:8, d:-0.2 } },
  oscar: { start:3.4, gains:[0.95,0.8,0.7,0.6,0.5,0.45,0.35,0.3,0.3,0.25,0.2,0.2], dip:null },
  rory:  { start:3.2, gains:[0.85,0.75,0.65,0.6,0.5,0.4,0.35,0.3,0.25,0.25,0.2,0.15], dip:{ m:4, d:-0.2 } },
};
function buildBabyMassSeriesFor(person){
  const prof = MASS_PROFILES[person.id];
  const pts = [];
  let v = prof.start;
  pts.push({ x:0, y: round2(v) });
  for(let m=1;m<MONTHS.length;m++){
    v += prof.gains[m-1];
    if(prof.dip && m === prof.dip.m){ v += prof.dip.d; }
    pts.push({ x:m, y: round2(v) });
  }
  return pts;
}

// BABY LENGTH (0–12 months)
const LENGTH_PROFILES = {
  ava:   { start:49, gains:[4.0,3.2,2.6,2.4,2.0,1.6,1.4,1.3,1.2,1.1,1.0,1.0], plateau:{ m:6, f:0.3 } },
  poppy: { start:50, gains:[4.2,3.4,2.8,2.4,2.0,1.8,1.5,1.4,1.3,1.2,1.1,1.0], plateau:null },
  chloe: { start:48, gains:[4.1,3.3,2.7,2.4,2.0,1.8,1.6,1.4,1.2,1.1,1.0,1.0], plateau:{ m:9, f:0.4 } },
  ella:  { start:50, gains:[4.3,3.5,2.9,2.5,2.1,1.8,1.6,1.5,1.3,1.2,1.1,1.0], plateau:{ m:5, f:0.5 } },
  max:   { start:51, gains:[4.2,3.4,2.8,2.5,2.1,1.8,1.6,1.4,1.3,1.1,1.0,1.0], plateau:{ m:8, f:0.3 } },
  noah:  { start:49, gains:[4.0,3.2,2.7,2.4,2.1,1.9,1.6,1.4,1.2,1.1,1.0,1.0], plateau:null },
  oscar: { start:50, gains:[4.4,3.6,3.0,2.6,2.2,1.8,1.6,1.5,1.3,1.2,1.1,1.0], plateau:{ m:7, f:0.4 } },
  rory:  { start:49, gains:[4.1,3.3,2.8,2.5,2.2,1.9,1.6,1.4,1.2,1.1,1.0,1.0], plateau:{ m:4, f:0.4 } },
};
function buildBabyLengthSeriesFor(person){
  const prof = LENGTH_PROFILES[person.id];
  const pts = [];
  let v = prof.start;
  pts.push({ x:0, y: round2(v) });
  for(let m=1;m<MONTHS.length;m++){
    let g = prof.gains[m-1];
    if(prof.plateau && m === prof.plateau.m){ g = Math.max(0.1, g - prof.plateau.f); }
    v += g;
    pts.push({ x:m, y: round2(v) });
  }
  return pts;
}

// BONE MASS (5–80)
const BONE_AGES = [5,10,15,20,30,40,50,60,70,80];
const BONE_BASE = [35,55,72,85,90,86,79,72,63,54];
const BONE_PROFILES = {
  ava:   { peakShift:-2, scale:1.01 },
  poppy: { peakShift:-2, scale:1.00 },
  chloe: { peakShift:-1, scale:0.99 },
  ella:  { peakShift:-1, scale:1.02 },
  max:   { peakShift:+1, scale:1.01 },
  noah:  { peakShift:+1, scale:0.99 },
  oscar: { peakShift:+0, scale:1.03 },
  rory:  { peakShift:+2, scale:1.00 },
};
function buildBoneSeriesFor(person){
  const prof = BONE_PROFILES[person.id];
  const pts = BONE_AGES.map((age, i) => {
    let y = BONE_BASE[i] * prof.scale;
    const shift = prof.peakShift;
    if(age === 30) y = (90 + (shift<0? +1: shift>0? -1: 0));
    if(age === 20) y = (85 + (shift<0? +1: shift>0? -1: 0));
    if(age === 40) y = (86 + (shift<0? 0: shift>0? -1: 0));
    return { x: age, y: round2(y) };
  });
  return pts;
}

// Build per‑dataset series arrays
function buildSeries(){
  return {
    babyMass: PEOPLE.map(p=>({ person:p, points: buildBabyMassSeriesFor(p) })),
    babyLength: PEOPLE.map(p=>({ person:p, points: buildBabyLengthSeriesFor(p) })),
    childHeight: PEOPLE.map(p=>({ person:p, points: buildChildHeightSeriesFor(p) })),
    boneMass: PEOPLE.map(p=>({ person:p, points: buildBoneSeriesFor(p) })),
  };
}

const SERIES = buildSeries();

// Shared rows conversion (assumes same X values per person within a dataset)
function toMultiSeriesRows(seriesForDataset, selectedIds){
  const xs = seriesForDataset[0]?.points.map(p=>p.x) || [];
  const rows = xs.map((x)=>({ name: String(x) }));
  seriesForDataset.forEach(({person, points})=>{
    if(!selectedIds.has(person.id)) return;
    points.forEach(p=>{
      const r = rows.find(row => Number(row.name) === p.x);
      if(r) r[person.id] = p.y;
    });
  });
  return rows;
}

// ----- Helper: compute numeric Y domain with padding for selected people -----
export function computeYDomain(rows, selectedIds, padLow = 10, padHigh = 5){
  const vals = [];
  rows.forEach(r => selectedIds.forEach(id => {
    const v = r[id];
    if (typeof v === 'number' && !Number.isNaN(v)) vals.push(v);
  }));
  if (!vals.length) return ['auto','auto'];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  return [Math.floor(min - padLow), Math.ceil(max + padHigh)];
}

// ------------------ Diaries ------------------
const DIARY_ENTRIES = {
  ava: [
    { age: 11, text: "I noticed my growth chart is climbing faster. I feel a bit more tired after PE but also stronger." },
    { age: 12, text: "My periods started this year. I keep a small kit in my bag so I feel ready at school." },
    { age: 12, text: "Sometimes I feel moody for no clear reason. Getting 9 hours of sleep helps me feel steady." },
    { age: 12, text: "I'm growing out of my trainers! I also sweat more after sports so I use deodorant." },
  ],
  poppy: [
    { age: 10, text: "This year I suddenly shot up! Mum says it’s a growth spurt. I need a new school jumper again." },
    { age: 11, text: "My periods started this year. I talked to a trusted adult and now I feel prepared for school days." },
    { age: 11, text: "I sometimes feel emotional quickly. A calm bedtime and screens off earlier help me sleep." },
    { age: 12, text: "I wake up hungry—my appetite is bigger while I’m growing fast!" },
  ],
  chloe: [
    { age: 11, text: "My legs ache sometimes after hockey—probably because I'm growing quickly." },
    { age: 12, text: "My periods started this year. I wrote the dates in a calendar to spot patterns." },
    { age: 12, text: "Spots have appeared on my forehead. I’m keeping a simple skincare routine." },
    { age: 12, text: "I was a bit grumpy this week. An early night made the next day much better." },
  ],
  ella: [
    { age: 12, text: "I began growing later than some friends, but now my trousers are all too short!" },
    { age: 13, text: "My periods started this year. I told my teacher so I can visit the bathroom when needed." },
    { age: 13, text: "I sometimes find it harder to fall asleep. Breathing exercises help me relax." },
    { age: 13, text: "I feel more confident talking about periods with friends and teachers." },
  ],
  max: [
    { age: 13, text: "This term I grew a lot and my voice sometimes cracks in choir practice." },
    { age: 13, text: "I felt restless at night. Stretching and reading instead of scrolling helped my sleep." },
    { age: 14, text: "I can run faster in football but I also get tired quicker after sprints." },
    { age: 14, text: "Some days I’m a bit snappy—saying sorry and taking a break helps." },
  ],
  noah: [
    { age: 13, text: "I’m taller than last year and I need bigger boots. My voice is getting deeper." },
    { age: 14, text: "I’m staying up too late sometimes. I’m trying to keep a regular bedtime." },
    { age: 15, text: "I noticed some facial hair starting to appear." },
    { age: 15, text: "I felt worried before a test; a walk after dinner calmed me down." },
  ],
  oscar: [
    { age: 12, text: "I started growing earlier than some of the boys. My appetite has increased a lot!" },
    { age: 13, text: "I felt extra sleepy this month. Going to bed earlier helped me focus in class." },
    { age: 14, text: "I get more sweaty after rugby, so I shower more often and bring deodorant." },
    { age: 14, text: "I felt a bit anxious about changing—talking to an adult made me feel better." },
  ],
  rory: [
    { age: 14, text: "I’m growing later than most in my class, but the nurse said everyone’s timing is different." },
    { age: 15, text: "Now I’m catching up fast—my jeans are too short again." },
    { age: 15, text: "I had trouble falling asleep, so I tried a wind‑down routine and it helped." },
    { age: 15, text: "Feeling a bit up‑and‑down this week; football practice cheered me up." },
  ],
};

function DiaryCard({ person, onViewChart }){
  const colour = COLOURS[person.id];
  const prof = CHILD_PROFILES[person.id];
  return (
    <Card>
      <CardContent className="p-4 space-y-2">
        <div className="flex items-center gap-2">
          <span className="inline-block w-3 h-3 rounded-sm" style={{ background: colour }} />
          <h3 className="font-semibold">{person.name} <span className="text-xs text-muted-foreground">({person.sex})</span></h3>
        </div>
        <p className="text-sm text-muted-foreground">Growth spurt window (from data): <b>{prof.spurt[0]}–{prof.spurt[1]}</b> years</p>
        <ul className="text-sm list-disc ml-5 space-y-1">
          {(DIARY_ENTRIES[person.id]||[]).map((e, i)=> (
            <li key={i}><b>Age {e.age}:</b> {e.text}</li>
          ))}
        </ul>
        <div className="flex justify-end">
          <Button size="sm" variant="outline" onClick={()=>onViewChart(person.id)}>
            View on chart
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ---- Runtime tests (console) ----
(function runTests(){
  // computeYDomain tests
  const sampleRows = [
    { name: '7', ava: 124, max: 126 },
    { name: '8', ava: 130, max: 131 },
    { name: '9', ava: 135, max: 136 },
  ];
  const d1 = computeYDomain(sampleRows, new Set(['ava','max']), 10, 5);
  console.assert(Array.isArray(d1) && d1.length === 2, 'computeYDomain should return a pair');
  console.assert(d1[0] === 114 && d1[1] === 141, `expected [114,141], got ${JSON.stringify(d1)}`);

  const d2 = computeYDomain(sampleRows, new Set(['ava']), 0, 0);
  console.assert(d2[0] === 124 && d2[1] === 135, `expected [124,135], got ${JSON.stringify(d2)}`);

  const d3 = computeYDomain([], new Set(['ava']));
  console.assert(d3[0] === 'auto' && d3[1] === 'auto', 'empty rows -> auto');

  // Diary period entries within spurt window tests for girls
  const girls = PEOPLE.filter(p=>p.sex==='F');
  girls.forEach(g=>{
    const sp = CHILD_PROFILES[g.id].spurt; // [start, end)
    const entries = (DIARY_ENTRIES[g.id]||[])
      .filter(e => /periods started/i.test(e.text));
    console.assert(entries.length >= 1, `${g.name} should have a period start entry`);
    const within = entries.some(e => e.age >= sp[0] && e.age < sp[1]);
    console.assert(within, `${g.name}'s period entry should fall within spurt window ${sp[0]}–${sp[1]}`);
  });

  // Bone arrays length tests
  console.assert(BONE_AGES.length === BONE_BASE.length, 'BONE_AGES and BONE_BASE must be equal length');
  const boneSeriesLen = buildBoneSeriesFor(PEOPLE[0]).length;
  console.assert(boneSeriesLen === BONE_AGES.length, 'Bone series length should match BONE_AGES');

  // NEW: computeYDomain with empty selection should return auto
  const d4 = computeYDomain(sampleRows, new Set());
  console.assert(d4[0] === 'auto' && d4[1] === 'auto', 'empty selection -> auto');

  // NEW: toMultiSeriesRows basic mapping for one person
  const oneSeries = [
    { person: PEOPLE[0], points: [{x:7,y:124},{x:8,y:130}] }
  ];
  const rowsTest = toMultiSeriesRows(oneSeries, new Set([PEOPLE[0].id]));
  console.assert(rowsTest.length === 2 && typeof rowsTest[0][PEOPLE[0].id] === 'number', 'rows should include numeric values for selected person');
})();

export default function GrowthDataInvestigator(){
  const [mainTab, setMainTab] = useState('data'); // 'data' | 'diaries'
  const [datasetId, setDatasetId] = useState("childHeight");
  const [view, setView] = useState("line");
  const [question, setQuestion] = useState("");
  const [conclusion, setConclusion] = useState("");
  const [selected, setSelected] = useState(new Set(PEOPLE.map(p=>p.id))); // default all visible
  const [zoomY, setZoomY] = useState(true); // zoomed Y for childHeight by default
  const chartRef = useRef(null);

  const datasetSeries = SERIES[datasetId];
  const rows = useMemo(()=> toMultiSeriesRows(datasetSeries, selected), [datasetId, selected]);

  const axes = useMemo(()=> ({
    babyMass: { xLabel: "Month", yLabel: "Mass (kg)", unit: "kg" },
    babyLength: { xLabel: "Month", yLabel: "Length (cm)", unit: "cm" },
    childHeight: { xLabel: "Age (years)", yLabel: "Height (cm)", unit: "cm" },
    boneMass: { xLabel: "Age (years)", yLabel: "Relative Bone Mass", unit: "index" },
  })[datasetId], [datasetId]);

  // When changing dataset, only auto-enable zoom for childHeight
  React.useEffect(()=>{ if(datasetId !== 'childHeight') setZoomY(false); else setZoomY(true); }, [datasetId]);

  const yDomain = useMemo(()=> {
    if(datasetId !== 'childHeight' || !zoomY) return undefined;
    return computeYDomain(rows, selected, 10, 5);
  }, [datasetId, zoomY, rows, selected]);

  // Selection helpers
  const setAll = () => setSelected(new Set(PEOPLE.map(p=>p.id)));
  const setNone = () => setSelected(new Set());
  const setFemales = () => setSelected(new Set(PEOPLE.filter(p=>p.sex==="F").map(p=>p.id)));
  const setMales = () => setSelected(new Set(PEOPLE.filter(p=>p.sex==="M").map(p=>p.id)));
  const togglePerson = (id) => setSelected(prev => { const n = new Set(prev); n.has(id)? n.delete(id) : n.add(id); return n; });

  const seriesForChart = PEOPLE.filter(p=>selected.has(p.id));

  // Jump from diaries to chart focused on one person
  const viewOnChart = (id) => {
    setMainTab('data');
    setDatasetId('childHeight');
    setZoomY(true);
    setView('line');
    setSelected(new Set([id]));
    setTimeout(()=>{ chartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50);
  };

  return (
    <div className="p-6 space-y-6">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold">Growth Data Investigator</h1>
          <p className="text-sm text-muted-foreground max-w-prose">Interactive KS2 tool to explore growth data. Switch between datasets (baby mass/length, child height, bone mass), view as line/bar/table, toggle individuals with consistent colours, zoom the child‑height Y‑axis to highlight spurts, and link charts with pupils’ diary entries about puberty.</p>
        </div>
      </header>

      {/* Main tabs: Data | Diaries */}
      <Tabs value={mainTab} onValueChange={setMainTab} className="w-full">
        <TabsList className="mb-3">
          <TabsTrigger value="data">Data explorer</TabsTrigger>
          <TabsTrigger value="diaries">Diaries</TabsTrigger>
        </TabsList>

        {/* DATA TAB */}
        {mainTab === 'data' && (
          <Card>
            <CardContent className="p-4">
              <div className="grid xl:grid-cols-4 gap-4">
                {/* Left column: dataset + view + toggles */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold">Dataset</label>
                  <Select value={datasetId} onValueChange={setDatasetId}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="Choose dataset"/></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="babyMass">Baby Mass (0–12 months)</SelectItem>
                      <SelectItem value="babyLength">Baby Length (0–12 months)</SelectItem>
                      <SelectItem value="childHeight">Child Height (7–16)</SelectItem>
                      <SelectItem value="boneMass">Bone Mass vs Age</SelectItem>
                    </SelectContent>
                  </Select>

                  <label className="text-sm font-semibold block mt-2">View</label>
                  <Tabs value={view} onValueChange={setView} className="w-full">
                    <TabsList className="grid grid-cols-3"><TabsTrigger value="line">Line</TabsTrigger><TabsTrigger value="bar">Bar</TabsTrigger><TabsTrigger value="table">Table</TabsTrigger></TabsList>
                  </Tabs>

                  {/* Child‑height options */}
                  {datasetId === 'childHeight' && (
                    <div className="mt-3 space-y-2">
                      <label className="text-sm font-semibold">Child Height options</label>
                      <label className="text-sm flex items-center gap-2">
                        <input type="checkbox" checked={zoomY} onChange={(e)=>setZoomY(e.target.checked)} />
                        Zoom Y‑axis to data (min−10 / max+5)
                      </label>
                      <p className="text-xs text-muted-foreground">Tip: A zoomed Y‑axis highlights changes (steeper slopes) but can make absolute differences look larger. Encourage pupils to read the axis scale carefully.</p>
                    </div>
                  )}

                  {/* People toggles */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold">People</span>
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" onClick={setAll}>All</Button>
                        <Button size="sm" variant="outline" onClick={setNone}>None</Button>
                        <Button size="sm" variant="outline" onClick={setFemales}>F</Button>
                        <Button size="sm" variant="outline" onClick={setMales}>M</Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {PEOPLE.map(p=>{
                        const on = selected.has(p.id);
                        const colour = COLOURS[p.id];
                        return (
                          <button key={p.id} onClick={()=>togglePerson(p.id)} className={`text-left text-sm px-2 py-1 rounded-md border flex items-center gap-2 ${on? 'bg-primary/10 border-primary' : 'bg-background'}`}>
                            <span className="inline-block w-3 h-3 rounded-sm" style={{ background: colour }} />
                            {on? <CheckSquare className="w-4 h-4"/> : <Square className="w-4 h-4"/>}
                            <span>{p.name} <span className="text-xs text-muted-foreground">({p.sex})</span></span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right: chart/table */}
                <div className="xl:col-span-3">
                  <div className="h-[420px] bg-card rounded-xl border p-3" ref={chartRef}>
                    {view !== 'table' && (
                      <ResponsiveContainer width="100%" height="100%">
                        {view === 'line' ? (
                          <LineChart data={rows} margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" label={{ value: axes.xLabel, position: 'insideBottom', offset: -5 }} />
                            <YAxis domain={yDomain} label={{ value: axes.yLabel, angle: -90, position: 'insideLeft' }} />
                            <Tooltip formatter={(v)=>v} labelFormatter={(l)=>`${axes.xLabel}: ${l}`} />
                            <Legend />
                            {datasetId === 'childHeight' && (
                              <ReferenceArea x1="11" x2="15" ifOverflow="hidden" opacity={0.08} />
                            )}
                            {PEOPLE.filter(p=>selected.has(p.id)).map((p) => (
                              <Line key={p.id} isAnimationActive={false} type="monotone" dataKey={p.id} name={`${p.name} (${p.sex})`} stroke={COLOURS[p.id]} dot={{ r: 2 }} strokeWidth={2.2} connectNulls />
                            ))}
                          </LineChart>
                        ) : (
                          <BarChart data={rows} margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" label={{ value: axes.xLabel, position: 'insideBottom', offset: -5 }} />
                            <YAxis label={{ value: axes.yLabel, angle: -90, position: 'insideLeft' }} />
                            <Tooltip formatter={(v)=>v} labelFormatter={(l)=>`${axes.xLabel}: ${l}`} />
                            <Legend />
                            {PEOPLE.filter(p=>selected.has(p.id)).map((p) => (
                              <Bar key={p.id} isAnimationActive={false} dataKey={p.id} name={`${p.name} (${p.sex})`} fill={COLOURS[p.id]} />
                            ))}
                          </BarChart>
                        )}
                      </ResponsiveContainer>
                    )}

                    {view === 'table' && (
                      <div className="overflow-auto h-full">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-muted">
                              <th className="text-left p-2 border-b">{axes.xLabel}</th>
                              {PEOPLE.filter(p=>selected.has(p.id)).map(p => (
                                <th key={p.id} className="text-left p-2 border-b">{p.name} ({p.sex}) [{axes.unit}]</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((r, idx) => (
                              <tr key={idx} className="odd:bg-muted/30">
                                <td className="p-2 border-b">{r.name}</td>
                                {PEOPLE.filter(p=>selected.has(p.id)).map(p => (
                                  <td key={p.id} className="p-2 border-b">{r[p.id] !== undefined ? r[p.id] : "—"}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Teacher prompts */}
                  <div className="grid md:grid-cols-3 gap-4 mt-4">
                    <InfoCard title="Compare & discuss">
                      <ul className="text-sm list-disc ml-4 space-y-1">
                        <li>Which girls show earlier spurts (≈11–13) and which boys later (≈13–15)?</li>
                        <li>Whose infant mass/length shows a dip or plateau — and when?</li>
                        <li>Who finishes tallest by 16? Who is most gradual or most variable?</li>
                      </ul>
                    </InfoCard>
                    <InfoCard title="Quick facts">
                      <p className="text-sm">Lines use the same x‑values for everyone (ages/months), so you can compare like‑for‑like. Variation comes from different increments, not shifted axes.</p>
                    </InfoCard>
                    <InfoCard title="Vocabulary">
                      <p className="text-sm">adolescence, puberty, growth spurt, plateau, variation, anomaly, prediction, evidence</p>
                    </InfoCard>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* DIARIES TAB */}
        {mainTab === 'diaries' && (
          <Card>
            <CardContent className="p-4">
              <div className="grid xl:grid-cols-4 gap-4">
                {/* Left: people filters reuse */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-semibold">People</span>
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" onClick={setAll}>All</Button>
                      <Button size="sm" variant="outline" onClick={setNone}>None</Button>
                      <Button size="sm" variant="outline" onClick={setFemales}>F</Button>
                      <Button size="sm" variant="outline" onClick={setMales}>M</Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {PEOPLE.map(p=>{
                      const on = selected.has(p.id);
                      const colour = COLOURS[p.id];
                      return (
                        <button key={p.id} onClick={()=>togglePerson(p.id)} className={`text-left text-sm px-2 py-1 rounded-md border flex items-center gap-2 ${on? 'bg-primary/10 border-primary' : 'bg-background'}`}>
                          <span className="inline-block w-3 h-3 rounded-sm" style={{ background: colour }} />
                          {on? <CheckSquare className="w-4 h-4"/> : <Square className="w-4 h-4"/>}
                          <span>{p.name} <span className="text-xs text-muted-foreground">({p.sex})</span></span>
                        </button>
                      );
                    })}
                  </div>
                  <InfoCard title="How to use diaries">
                    <p className="text-sm">Read entries and compare the ages to the growth spurt windows shown. Use <b>View on chart</b> to link narrative evidence to the data.</p>
                  </InfoCard>
                </div>

                {/* Right: diary cards */}
                <div className="xl:col-span-3 grid md:grid-cols-2 gap-3">
                  {PEOPLE.filter(p=>selected.has(p.id)).map(p => (
                    <DiaryCard key={p.id} person={p} onViewChart={viewOnChart} />
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </Tabs>

      {/* Investigation Builder */}
      <Card>
        <CardContent className="p-4">
          <h2 className="text-xl font-semibold mb-2">Investigation Builder</h2>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold">Your question</label>
              <Input value={question} onChange={(e)=>setQuestion(e.target.value)} placeholder="e.g. Who shows the earliest spurt and how does it compare to the latest?"/>
              <div className="text-xs text-muted-foreground">Tip: Name two people and quantify: cm gained between specific ages or months.</div>
              <div className="mt-2 space-y-2">
                <label className="text-sm font-semibold">Helpful sentence starters</label>
                <div className="text-sm p-2 rounded-lg bg-muted">Between ages … and …, <b>Name</b> grew by … cm, whereas <b>Name</b> grew by … cm.<br/>In month … the mass/length showed a … (dip/plateau), which then … (recovered/slowed).<br/>By age 16, <b>Name</b> reached … cm, the tallest among the group.</div>
              </div>
            </div>
            <div className="md:col-span-2 space-y-2">
              <label className="text-sm font-semibold">Conclusion</label>
              <Textarea rows={5} value={conclusion} onChange={(e)=>setConclusion(e.target.value)} placeholder="Write your comparative conclusion in clear scientific language…"/>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={()=>setConclusion((c)=> (c + (c ? "\n" : "") + "The data show that …"))}>Add starter</Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <footer className="text-xs text-muted-foreground">
        <p>Aligned with KS2 enquiry skills: asking questions; setting up simple enquiries and fair tests; making observations; presenting data (tables, bar charts, and line graphs); drawing conclusions and making predictions; using evidence to support findings.</p>
      </footer>
    </div>
  );
}

function InfoCard({ title, children }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <Info className="w-4 h-4"/> <h3 className="font-semibold">{title}</h3>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}
