import LoginForm from "@/components/LoginForm";

export default function Login() {
  return (
    <div className="login">
      <div className="card">
        <h1 style={{ marginBottom: 6 }}>Seguimiento de redes</h1>
        <p className="muted" style={{ marginTop: 0 }}>Ingresa con tu correo. El acceso lo asigna el equipo.</p>
        <LoginForm />
      </div>
    </div>
  );
}
