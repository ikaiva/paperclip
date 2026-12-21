window.PC_DATA = {
  meta: { note: "Simulated prototype data only. No production services, no real candidate data, no real AI evaluations." },
  users: [{ id:"u1", name:"Asha Menon", org:"Northstar Talent", role:"Recruiter" }],
  roles: [
    {
      id:"role_backend",
      title:"Senior Backend Engineer",
      location:"Bengaluru",
      employmentType:"Full-time",
      lifecycle:"Active",
      active:true,
      latestPublishedVersion:3,
      updatedAt:"2026-05-13T10:24:00Z",
      config: {
        jobDescription:"Backend engineer for API and data services. Owns reliable services and production-quality code.",
        mandatory:["C# / .NET backend development","SQL / relational databases","Production API design"],
        preferred:["PostgreSQL","Distributed systems","Cloud deployment"],
        experience:"5+ years backend engineering",
        noticePeriod:"<= 30 days",
        strictness:"Standard",
        knockoutRules:["Missing core .NET backend evidence","Notice period above 30 days when clearly stated"]
      },
      versions:[
        {version:1,publishedAt:"2026-04-10T09:00:00Z",author:"Asha Menon",summary:"Initial role configuration.",changes:["Created role","Set mandatory .NET/SQL/API requirements"]},
        {version:2,publishedAt:"2026-04-22T09:00:00Z",author:"Asha Menon",summary:"Added notice-period rule and preferred PostgreSQL.",changes:["Added notice period <= 30 days","Added PostgreSQL as preferred"]},
        {version:3,publishedAt:"2026-05-10T09:00:00Z",author:"Asha Menon",summary:"Tightened evidence expectations for production API ownership.",changes:["Added production API design as mandatory","Clarified knockout rules"]}
      ],
      draftChanges:null
    },
    {
      id:"role_frontend",
      title:"Frontend Engineer",
      location:"Remote (India)",
      employmentType:"Full-time",
      lifecycle:"Paused",
      active:false,
      latestPublishedVersion:1,
      updatedAt:"2026-05-01T12:00:00Z",
      config: {
        jobDescription:"Frontend engineer for product UI development.",
        mandatory:["React","TypeScript","Accessible UI implementation"],
        preferred:["Design systems","Testing"],
        experience:"3+ years frontend engineering",
        noticePeriod:"<= 45 days",
        strictness:"Standard",
        knockoutRules:["No React evidence"]
      },
      versions:[
        {version:1,publishedAt:"2026-05-01T11:00:00Z",author:"Asha Menon",summary:"Initial frontend role.",changes:["Created role","Set React/TypeScript/accessibility requirements"]}
      ],
      draftChanges:null
    },
    {
      id:"role_data",
      title:"Data Analyst",
      location:"Mumbai",
      employmentType:"Contract",
      lifecycle:"Draft",
      active:false,
      latestPublishedVersion:0,
      updatedAt:"2026-05-12T08:00:00Z",
      config: {
        jobDescription:"Draft role for analytics hiring.",
        mandatory:["SQL","Excel/Sheets"],
        preferred:["Power BI"],
        experience:"2+ years",
        noticePeriod:"<= 30 days",
        strictness:"Light",
        knockoutRules:[]
      },
      versions:[],
      draftChanges:{note:"Draft not published yet."}
    }
  ],
  evaluations: [
    {id:"EV-2026-00124", roleId:"role_backend", configVersion:3, timestamp:"2026-05-13T10:24:00Z", verdict:"Strong Match", score:82, confidence:"High", status:"Completed",
     summary:"Strong backend evidence across C#/.NET and API work. Experience appears relevant. Notice period evidence is available.",
     knockout:[], strengths:["Strong .NET backend evidence","Relevant API ownership experience"], gaps:["Limited cloud deployment evidence"],
     mandatory:[{req:"C# / .NET backend development",result:"Met",evidence:"Supported",impact:"High",note:"Multiple backend responsibilities described."},{req:"SQL / relational databases",result:"Met",evidence:"Supported",impact:"High",note:"SQL experience evidenced in project work."},{req:"Production API design",result:"Met",evidence:"Supported",impact:"High",note:"API design and maintenance evidence present."}],
     preferred:[{req:"PostgreSQL",result:"Partially met",evidence:"Partially supported",impact:"Medium",note:"SQL evidence present; PostgreSQL named but depth unclear."},{req:"Distributed systems",result:"Missing evidence",evidence:"Missing evidence",impact:"Low",note:"No clear distributed-systems evidence."}],
     experience:{result:"Met",note:"5+ years relevant backend experience indicated."}, notice:{result:"Met",note:"Notice period stated within 30 days."},
     reasoning:"The assessment is based on explicit evidence in the provided profile. Mandatory requirements are met with adequate support. Preferred gaps remain, but no knockout condition was triggered."},
    {id:"EV-2026-00123", roleId:"role_backend", configVersion:3, timestamp:"2026-05-13T09:58:00Z", verdict:"Partial Match", score:61, confidence:"Medium", status:"Completed",
     summary:"Core .NET evidence present, but production SQL ownership and notice period are not sufficiently evidenced.",
     knockout:[], strengths:[".NET backend experience"], gaps:["SQL production evidence missing","Notice period unknown"],
     mandatory:[{req:"C# / .NET backend development",result:"Met",evidence:"Supported",impact:"High",note:"C#/.NET mentioned with role evidence."},{req:"SQL / relational databases",result:"Missing evidence",evidence:"Missing evidence",impact:"High",note:"SQL mentioned but no production ownership evidence."},{req:"Production API design",result:"Partially met",evidence:"Partially supported",impact:"High",note:"API exposure mentioned; scope unclear."}],
     preferred:[{req:"PostgreSQL",result:"Missing evidence",evidence:"Missing evidence",impact:"Medium",note:"Not evidenced."}],
     experience:{result:"Met",note:"Experience appears adequate."}, notice:{result:"Unknown",note:"Notice period not stated."},
     reasoning:"Mandatory requirement for SQL lacks supporting evidence. This is treated as missing evidence, not a confirmed absence. Confidence is reduced due to unknown notice period."},
    {id:"EV-2026-00122", roleId:"role_backend", configVersion:3, timestamp:"2026-05-13T09:10:00Z", verdict:"Insufficient Evidence", score:null, confidence:"Low", status:"Completed",
     summary:"Available information is too limited to make a reliable assessment.",
     knockout:[], strengths:["Some backend-related signals"], gaps:["Insufficient evidence across mandatory requirements"],
     mandatory:[{req:"C# / .NET backend development",result:"Unknown",evidence:"Missing evidence",impact:"High",note:"Not enough detail."},{req:"SQL / relational databases",result:"Unknown",evidence:"Missing evidence",impact:"High",note:"Not enough detail."},{req:"Production API design",result:"Unknown",evidence:"Missing evidence",impact:"High",note:"Not enough detail."}],
     preferred:[], experience:{result:"Unknown",note:"Experience not clearly evidenced."}, notice:{result:"Unknown",note:"Notice period not stated."},
     reasoning:"The system cannot responsibly produce a confident match verdict from the available evidence. Missing evidence is shown explicitly."},
    {id:"EV-2026-00121", roleId:"role_backend", configVersion:3, timestamp:"2026-05-12T17:42:00Z", verdict:"Not Recommended", score:34, confidence:"High", status:"Completed",
     summary:"Mandatory backend evidence is not met based on available information and a knockout rule applies.",
     knockout:["Missing core .NET backend evidence"], strengths:["General software experience"], gaps:["Core .NET backend evidence not demonstrated"],
     mandatory:[{req:"C# / .NET backend development",result:"Not met",evidence:"Contradicted",impact:"High",note:"Profile evidence points to unrelated stack; no C#/.NET production evidence."},{req:"SQL / relational databases",result:"Partially met",evidence:"Partially supported",impact:"High",note:"Some SQL mention."},{req:"Production API design",result:"Missing evidence",evidence:"Missing evidence",impact:"High",note:"No clear API ownership evidence."}],
     preferred:[], experience:{result:"Partially met",note:"Experience exists but not aligned to role."}, notice:{result:"Unknown",note:"Not stated."},
     reasoning:"A configured knockout condition was triggered because core .NET backend evidence was not met. The score remains secondary to the knockout."},
    {id:"EV-2026-00120", roleId:"role_backend", configVersion:2, timestamp:"2026-05-09T14:05:00Z", verdict:"Match", score:74, confidence:"Medium", status:"Completed",
     summary:"Good fit against v2 configuration. Evaluated before v3 added stricter API ownership requirement.",
     knockout:[], strengths:[".NET and SQL evidence"], gaps:["API ownership less explicit (v2 did not require same emphasis)"],
     mandatory:[{req:"C# / .NET backend development",result:"Met",evidence:"Supported",impact:"High",note:"Supported."},{req:"SQL / relational databases",result:"Met",evidence:"Supported",impact:"High",note:"Supported."}],
     preferred:[{req:"PostgreSQL",result:"Partially met",evidence:"Partially supported",impact:"Medium",note:"Some evidence."}],
     experience:{result:"Met",note:"Relevant."}, notice:{result:"Met",note:"Within limit."},
     reasoning:"This evaluation is pinned to Configuration v2 and was not recalculated when v3 was published."},
    {id:"EV-2026-00119", roleId:"role_backend", configVersion:3, timestamp:"2026-05-12T12:00:00Z", verdict:null, score:null, confidence:null, status:"Failed",
     failureCode:"PROVIDER_UNAVAILABLE", failureMessageSafe:"The evaluation provider was unavailable. No result was fabricated.",
     summary:"Evaluation could not be completed due to a provider error. No result was fabricated.",
     knockout:[], strengths:[], gaps:[], mandatory:[], preferred:[], experience:{result:"Unknown",note:"Not assessed."}, notice:{result:"Unknown",note:"Not assessed."},
     reasoning:"The evaluation provider was unavailable. The system recorded a failed evaluation state and did not produce a score or verdict."}
  ]
};

/* Immutable published snapshots and prototype metadata.
   Versions carry their own config payload; edits never mutate a published version. */
(function () {
  const d = window.PC_DATA;
  const backend = d.roles.find(r => r.id === "role_backend");
  const v3 = JSON.parse(JSON.stringify(backend.config));
  const v2 = JSON.parse(JSON.stringify(v3));
  v2.mandatory = ["C# / .NET backend development", "SQL / relational databases"];
  v2.knockoutRules = ["Notice period above 30 days when clearly stated"];
  const v1 = JSON.parse(JSON.stringify(v2));
  v1.noticePeriod = "";
  v1.preferred = [];
  v1.knockoutRules = [];
  backend.versions[0].config = v1;
  backend.versions[1].config = v2;
  backend.versions[2].config = v3;
  d.roles.filter(r => r.versions && r.versions.length).forEach(r => {
    r.versions.forEach(v => { if (!v.config) v.config = JSON.parse(JSON.stringify(r.config)); });
  });
  d.meta.confidenceScaleNote = "Prototype confidence scale [Proposal]: High / Medium / Low / Unknown";
  d.evaluations.forEach(e => {
    if (!e.engineVersion) e.engineVersion = "Prototype Engine v1";
    if (!e.rubricVersion) e.rubricVersion = "Rubric v1";
  });
})();
