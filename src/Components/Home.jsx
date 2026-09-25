import React from "react";
import p2 from '../assets/p2.jpg'

const Home = () => {
  return (
  <div style={{
    minHeight: "100vh",
    backgroundImage: `url(${p2})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  }}>
    <h1 style={{ textAlign: "center",color:"white" }}>ABES EC Student Login Page</h1>
    <div
  style={{
    minHeight: "100vh",
   
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  }}
>
  <div
    style={{
      backgroundColor: "white",
      padding: "30px",
      borderRadius: "10px",
      width: "300px",
    }}
  >
    <h2 style={{ textAlign: "center" }}>Login</h2>

    <input
      type="email"
      placeholder="Enter Email"
      style={{
        width: "100%",
        padding: "10px",
        marginBottom: "15px",
        boxSizing: "border-box",
      }}
    />

    <input
      type="password"
      placeholder="Enter Password"
      style={{
        width: "100%",
        padding: "10px",
        marginBottom: "15px",
        boxSizing: "border-box",
      }}
    />

    <button
      style={{
        width: "100%",
        padding: "10px",
        backgroundColor: "blue",
        color: "white",
        border: "none",
        borderRadius: "5px",
      }}
    >
      Login
    </button>
  </div>
</div>
  </div>

    

  );
};

export default Home;