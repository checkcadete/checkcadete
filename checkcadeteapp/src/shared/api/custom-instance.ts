import { AxiosRequestConfig, AxiosResponse } from 'axios';
import { api } from '@/shared/utils/apiClient.util';

/**
 * Mutator customizado para o Orval (httpClient: 'axios') utilizar a instância do Axios pré-configurada da aplicação.
 * Assinatura compatível com a geração do Orval: (config, options) => Promise<T>
 * Retorna diretamente o corpo da resposta, que é o tipo T gerado pelo Orval.
 */
export const customInstance = <T>(
  config: AxiosRequestConfig,
  options?: AxiosRequestConfig
): Promise<T> => {
  return api({
    ...config,
    ...options,
  }).then((response: AxiosResponse<T>) => response.data);
};

export default customInstance;
