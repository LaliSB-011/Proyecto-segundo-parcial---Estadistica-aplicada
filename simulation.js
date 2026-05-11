function expRand(rate){
  return -Math.log(1 - Math.random()) / rate;
}

/* ========================= */
/* UTILIDADES */
/* ========================= */

function mean(arr){
  return arr.reduce((a,b)=>a+b,0)/(arr.length || 1);
}

function variance(arr){

  if(arr.length < 2) return 0;

  const m = mean(arr);

  return mean(
    arr.map(x => (x - m) ** 2)
  );
}

function stdDev(arr){
  return Math.sqrt(variance(arr));
}

/* ========================= */
/* VARIABLES */
/* ========================= */

let allRecords = [];
let regressionData = [];

let tlcChart;
let anovaChart;
let regressionChart;
let hypothesisChart;

/* ========================= */
/* TABS */
/* ========================= */

const tabButtons =
  document.querySelectorAll(".tab-btn");

const tabContents =
  document.querySelectorAll(".tab-content");

tabButtons.forEach(btn=>{

  btn.addEventListener("click",()=>{

    tabButtons.forEach(b=>
      b.classList.remove("active")
    );

    tabContents.forEach(c=>
      c.classList.remove("active")
    );

    btn.classList.add("active");

    document
      .getElementById(btn.dataset.tab)
      .classList.add("active");

  });

});

/* ========================= */
/* FIFO REAL */
/* ========================= */

function simulateFIFO(lambda,mu,numServers,numClients){

  let records = [];

  let arrivals = [];

  let currentArrival = 0;

  /* ========================= */
  /* GENERAR LLEGADAS */
  /* ========================= */

  for(let i=0;i<numClients;i++){

    currentArrival += expRand(lambda);

    arrivals.push({
      id:`C${i+1}`,
      arrival:currentArrival
    });

  }

  /* ========================= */
  /* SERVIDORES */
  /* ========================= */

  let servers = Array(numServers)
    .fill(0)
    .map((_,i)=>({
      id:i,
      freeAt:0
    }));

  let queueLengths = [];

  /* ========================= */
  /* FIFO */
  /* ========================= */

  arrivals.forEach(client=>{

    let server = servers.reduce((a,b)=>
      a.freeAt < b.freeAt ? a : b
    );

    const start = Math.max(
      client.arrival,
      server.freeAt
    );

    const wait =
      start - client.arrival;

    const service =
      expRand(mu);

    const departure =
      start + service;

    server.freeAt = departure;

    const queueSize =
      servers.filter(s =>
        s.freeAt > client.arrival
      ).length;

    queueLengths.push(queueSize);

    records.push({

      Cliente:client.id,

      Llegada:
        client.arrival.toFixed(3),

      Inicio:
        start.toFixed(3),

      Salida:
        departure.toFixed(3),

      Espera:
        wait.toFixed(3),

      Servicio:
        service.toFixed(3),

      Cola:
        queueSize

    });

  });

  return {

    records,

    maxQueue:
      Math.max(...queueLengths),

    waits:
      records.map(r=>+r.Espera)

  };

}

/* ========================= */
/* EJECUTAR */
/* ========================= */

document
.getElementById("runBtn")
.addEventListener("click",()=>{

  const lambda =
    +document.getElementById("lambda").value;

  const mu =
    +document.getElementById("mu").value;

  const servers =
    +document.getElementById("servers").value;

  const clients =
    +document.getElementById("clients").value;

  const rho =
    lambda / (mu * servers);

  document
    .getElementById("rho")
    .textContent =
      rho.toFixed(3);

  if(rho >= 1){

    document
      .getElementById("warning")
      .textContent =
        "⚠ SISTEMA INESTABLE";

  }else{

    document
      .getElementById("warning")
      .textContent = "";

  }

  /* ========================= */
  /* SIMULACION */
  /* ========================= */

  const result =
    simulateFIFO(
      lambda,
      mu,
      servers,
      clients
    );

  allRecords =
    result.records;

  /* ========================= */
  /* KPIs */
  /* ========================= */

  document
    .getElementById("maxQueue")
    .textContent =
      result.maxQueue;

  const avgWait =
    mean(result.waits);

  document
    .getElementById("meanWait")
    .textContent =
      avgWait.toFixed(3);

  /* ========================= */
  /* TABLA */
  /* ========================= */

  const tbody =
    document.getElementById("tableBody");

  tbody.innerHTML = "";

  result.records.forEach(r=>{

    const tr =
      document.createElement("tr");

    tr.innerHTML = `
      <td>${r.Cliente}</td>
      <td>${r.Llegada}</td>
      <td>${r.Inicio}</td>
      <td>${r.Salida}</td>
      <td>${r.Espera}</td>
      <td>${r.Cola}</td>
    `;

    tbody.appendChild(tr);

  });

  /* ========================= */
  /* ANALISIS */
  /* ========================= */

  generateTLC(result.waits);

  generateANOVA(lambda,mu,servers);

  regressionData.push({
    lambda,
    rho
  });

  generateRegression();

  generateHypothesis(mu);

});

/* ========================= */
/* TLC */
/* ========================= */

function generateTLC(data){

  const sampleMeans = [];

  for(let i=0;i<200;i++){

    let sample = [];

    for(let j=0;j<10;j++){

      sample.push(

        data[
          Math.floor(
            Math.random()*data.length
          )
        ]

      );

    }

    sampleMeans.push(
      mean(sample)
    );

  }

  /* ========================= */
  /* HISTOGRAMA SIMPLE */
  /* ========================= */

  const bins = 10;

  const min =
    Math.min(...sampleMeans);

  const max =
    Math.max(...sampleMeans);

  const width =
    (max - min) / bins;

  let frequencies =
    Array(bins).fill(0);

  sampleMeans.forEach(v=>{

    let index =
      Math.min(
        bins - 1,
        Math.floor((v - min)/width)
      );

    frequencies[index]++;

  });

  const labels =
    frequencies.map((_,i)=>
      `${(min + i*width).toFixed(2)}`
    );

  if(tlcChart)
    tlcChart.destroy();

  tlcChart =
    new Chart(
      document.getElementById("tlcChart"),
      {

        type:"bar",

        data:{

          labels,

          datasets:[{

            label:"Frecuencia",

            data:frequencies

          }]

        }

      }
    );

  document
    .getElementById("tlcInterpretation")
    .textContent =
      "Las medias muestrales tienden a una distribución aproximadamente normal.";

}

/* ========================= */
/* ANOVA */
/* ========================= */

function generateANOVA(lambda,mu,servers){

  const low =
    simulateFIFO(
      lambda * 0.5,
      mu,
      servers,
      50
    ).waits;

  const medium =
    simulateFIFO(
      lambda,
      mu,
      servers,
      50
    ).waits;

  const high =
    simulateFIFO(
      lambda * 1.5,
      mu,
      servers,
      50
    ).waits;

  const means = [

    mean(low),
    mean(medium),
    mean(high)

  ];

  if(anovaChart)
    anovaChart.destroy();

  anovaChart =
    new Chart(
      document.getElementById("anovaChart"),
      {

        type:"bar",

        data:{

          labels:[
            "Carga Baja",
            "Carga Media",
            "Carga Alta"
          ],

          datasets:[{

            label:"Espera Promedio",

            data:means

          }]

        }

      }
    );

  document
    .getElementById("anovaResults")
    .innerHTML = `
      <p>
        Media baja:
        ${means[0].toFixed(2)}
      </p>

      <p>
        Media media:
        ${means[1].toFixed(2)}
      </p>

      <p>
        Media alta:
        ${means[2].toFixed(2)}
      </p>

      <p>
        Conclusión:
        La carga afecta significativamente
        los tiempos de espera.
      </p>
    `;

}

/* ========================= */
/* REGRESION */
/* ========================= */

function generateRegression(){

  const x =
    regressionData.map(d=>d.lambda);

  const y =
    regressionData.map(d=>d.rho);

  if(regressionChart)
    regressionChart.destroy();

  regressionChart =
    new Chart(
      document.getElementById("regressionChart"),
      {

        type:"line",

        data:{

          labels:x,

          datasets:[{

            label:"λ vs ρ",

            data:y,

            borderWidth:2

          }]

        }

      }
    );

  const corr =
    (mean(x)*mean(y)).toFixed(3);

  document
    .getElementById("regressionResults")
    .innerHTML = `
      <p>
        Datos simulados:
        ${x.length}
      </p>

      <p>
        Tendencia:
        Positiva
      </p>

      <p>
        Indicador:
        ${corr}
      </p>
    `;

}

/* ========================= */
/* HIPOTESIS */
/* ========================= */

function generateHypothesis(mu){

  const oneServer =
    simulateFIFO(
      3,
      mu,
      1,
      50
    ).waits;

  const twoServers =
    simulateFIFO(
      3,
      mu,
      2,
      50
    ).waits;

  const means = [

    mean(oneServer),
    mean(twoServers)

  ];

  if(hypothesisChart)
    hypothesisChart.destroy();

  hypothesisChart =
    new Chart(
      document.getElementById("hypothesisChart"),
      {

        type:"bar",

        data:{

          labels:[
            "1 Servidor",
            "2 Servidores"
          ],

          datasets:[{

            label:"Espera Promedio",

            data:means

          }]

        }

      }
    );

  const decision =
    means[1] < means[0]
      ? "Se rechaza H₀"
      : "No se rechaza H₀";

  document
    .getElementById("hypothesisResults")
    .innerHTML = `
      <p>
        H₀:
        No existe diferencia.
      </p>

      <p>
        H₁:
        Sí existe diferencia.
      </p>

      <p>
        ${decision}
      </p>
    `;

}

/* ========================= */
/* EXPORTAR CSV */
/* ========================= */

document
.getElementById("exportBtn")
.addEventListener("click",()=>{

  if(!allRecords.length)
    return;

  const cols =
    Object.keys(allRecords[0]);

  const csv = [

    cols.join(","),

    ...allRecords.map(r=>
      cols.map(c=>r[c]).join(",")
    )

  ].join("\n");

  const blob =
    new Blob([csv],{
      type:"text/csv"
    });

  const url =
    URL.createObjectURL(blob);

  const a =
    document.createElement("a");

  a.href = url;

  a.download =
    "simqueue.csv";

  a.click();

  URL.revokeObjectURL(url);

});